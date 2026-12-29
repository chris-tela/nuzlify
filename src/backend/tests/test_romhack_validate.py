"""Tests for scripts/validate_romhack.py and the rom hack JSON schemas."""
import json
import shutil
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))

import validate_romhack  # noqa: E402

TEMPLATE = ROOT / "src" / "data" / "rom_hacks" / "_template"


@pytest.fixture
def example_hack(tmp_path):
    """A hack folder built from the template's meta.json and examples/."""
    hack = tmp_path / "pokemon_example_hack"
    hack.mkdir()
    shutil.copy(TEMPLATE / "meta.json", hack / "meta.json")
    shutil.copytree(TEMPLATE / "examples", hack, dirs_exist_ok=True)
    return hack


def _edit(path: Path, change) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    change(data)
    path.write_text(json.dumps(data), encoding="utf-8")


@pytest.mark.parametrize("schema", sorted(validate_romhack.SCHEMAS.glob("*.schema.json")), ids=lambda p: p.name)
def test_schemas_are_valid(schema):
    Draft202012Validator.check_schema(json.loads(schema.read_text(encoding="utf-8")))


def test_every_output_file_has_a_schema():
    for schema in validate_romhack.FILES.values():
        assert (validate_romhack.SCHEMAS / schema).is_file()


def test_template_examples_pass(example_hack):
    report = validate_romhack.validate(example_hack)
    assert report.errors == []
    assert report.warnings == []
    # The template leaves out battle.json, which is only for hacks that change the rules.
    assert set(validate_romhack.FILES) - set(report.checked) == {"battle.json"}


def test_public_meta_files_pass():
    for hack in validate_romhack.hack_dirs():
        report = validate_romhack.validate(hack)
        assert report.errors == [], hack.name


def test_missing_meta_is_an_error(tmp_path):
    report = validate_romhack.validate(tmp_path)
    assert report.errors == ["meta.json is missing"]


def test_gym_leader_must_be_a_trainer(example_hack):
    _edit(example_hack / "trainers" / "gyms.json",
          lambda d: d["gyms"][0].update(leader_trainer_id="EX_NOBODY"))
    report = validate_romhack.validate(example_hack)
    assert any("EX_NOBODY" in e for e in report.errors)


def test_schema_errors_name_the_field(example_hack):
    _edit(example_hack / "trainers" / "trainers.json",
          lambda d: d["trainers"][0]["pokemon"][0].update(level=101))
    report = validate_romhack.validate(example_hack)
    assert any("trainers/0/pokemon/0/level" in e for e in report.errors)


def test_duplicate_trainer_ids_warn(example_hack):
    _edit(example_hack / "trainers" / "trainers.json",
          lambda d: d["trainers"][1].update(id=d["trainers"][0]["id"]))
    report = validate_romhack.validate(example_hack)
    assert any("duplicate trainer id" in w for w in report.warnings)


def test_unknown_encounter_location_warns(example_hack):
    _edit(example_hack / "locations" / "location_encounters.json",
          lambda d: d["routes"][0].update(name="route 999"))
    report = validate_romhack.validate(example_hack)
    assert any("route 999" in w for w in report.warnings)


def test_invalid_json_is_an_error(example_hack):
    (example_hack / "trainers" / "gyms.json").write_text("{not json", encoding="utf-8")
    report = validate_romhack.validate(example_hack)
    assert any("not valid JSON" in e for e in report.errors)


def test_cli_strict_fails_on_warnings(example_hack, capsys):
    _edit(example_hack / "locations" / "location_encounters.json",
          lambda d: d["routes"][0].update(name="route 999"))
    assert validate_romhack.main([str(example_hack)]) == 0
    assert validate_romhack.main([str(example_hack), "--strict"]) == 1


# Species names

def test_species_list_comes_from_the_public_sample():
    known = validate_romhack.known_species()
    assert len(known) > 1000
    # Base species, forms and punctuation slugs are all there.
    assert {"zigzagoon", "mr-mime", "farfetchd", "rotom-wash", "silvally-fire", "tapu-lele"} <= known


def test_trainer_typo_is_an_error_with_a_suggestion(example_hack):
    _edit(example_hack / "trainers" / "trainers.json",
          lambda d: d["trainers"][0]["pokemon"][0].update(lookup_name="zigzagon"))
    report = validate_romhack.validate(example_hack)
    (error,) = [e for e in report.errors if "zigzagon" in e]
    assert "EX_YOUNGSTER_CALVIN_ROUTE_102" in error
    assert "did you mean 'zigzagoon'" in error


def test_encounter_special_and_starter_slugs_are_checked(example_hack):
    _edit(example_hack / "locations" / "location_encounters.json",
          lambda d: d["routes"][0]["data"][0][0].update(name="houndour-(cant-get-anything)"))
    _edit(example_hack / "locations" / "special_encounters.json",
          lambda d: d["encounters"][0].update(slug="trecko"))
    _edit(example_hack / "meta.json", lambda m: m.update(starters=["treecko", "torchik", "mudkip"]))
    errors = validate_romhack.validate(example_hack).errors
    assert any("location_encounters.json" in e and "did you mean 'houndour'" in e for e in errors)
    assert any("special_encounters.json" in e and "'trecko'" in e and "treecko" in e for e in errors)
    assert any("meta.json: starters/1" in e and "torchic" in e for e in errors)


def test_extra_species_are_accepted(example_hack):
    _edit(example_hack / "trainers" / "trainers.json",
          lambda d: d["trainers"][0]["pokemon"][0].update(lookup_name="f-00"))
    assert any("'f-00'" in e for e in validate_romhack.validate(example_hack).errors)
    _edit(example_hack / "meta.json", lambda m: m.update(extra_species=["f-00"]))
    assert validate_romhack.validate(example_hack).errors == []


def test_missing_species_list_is_a_warning(example_hack):
    report = validate_romhack.Report(hack="x")
    validate_romhack.check_species(report, {"meta.json": {"starters": ["anything"]}}, known=frozenset())
    assert report.errors == [] and len(report.warnings) == 1


def test_meta_schema_requires_the_mechanics_generation(example_hack):
    _edit(example_hack / "meta.json", lambda m: m.pop("species_generation"))
    assert any("species_generation" in e for e in validate_romhack.validate(example_hack).errors)


def test_level_caps_accept_pairs_and_fight_objects(example_hack):
    _edit(example_hack / "meta.json", lambda m: m.update(level_caps=[["Leader Roxanne", 15]]))
    assert validate_romhack.validate(example_hack).errors == []
    _edit(example_hack / "meta.json", lambda m: m.update(level_caps=[{"boss": "Roxanne", "cap": 15}]))
    assert validate_romhack.validate(example_hack).errors != []
