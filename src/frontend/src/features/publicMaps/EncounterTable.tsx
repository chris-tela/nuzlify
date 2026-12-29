import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import {
  bestRate,
  formatConditionLabel,
  getConditionIcon,
  getEncounterMethodIcon,
  type ParsedEncounter,
} from '@nuzlify/shared/utils/encounterIcons';

interface Line {
  key: string;
  pokemon: string;
  level: string | null;
  method: string;
  cond: string | null;
  rate: number;
  special: boolean;
}

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One table row per Pokémon, method and condition, most common first; special slots (swarms, radio) last. */
function lines(rows: ParsedEncounter[]): Line[] {
  const out: Line[] = [];
  const sorted = [...rows].sort((a, b) => bestRate(b) - bestRate(a));
  for (const special of [false, true]) {
    sorted.forEach((e, i) => {
      const level =
        e.minLevel > 0 ? `Lv. ${e.minLevel}${e.maxLevel > 0 && e.maxLevel !== e.minLevel ? `-${e.maxLevel}` : ''}` : null;
      for (const m of e.methods.filter((x) => x.special === special)) {
        const entries = Object.entries(m.rates);
        if (special) {
          const rate = m.rates.default || entries[0]?.[1] || 0;
          out.push({ key: `${i}-${m.method}-s`, pokemon: e.pokemon, level, method: m.method, cond: m.special_condition ?? 'special', rate, special });
        } else if (entries.length === 0 || (entries.length === 1 && entries[0][0] === 'default')) {
          out.push({ key: `${i}-${m.method}`, pokemon: e.pokemon, level, method: m.method, cond: null, rate: entries[0]?.[1] ?? 0, special });
        } else {
          for (const [cond, rate] of entries) {
            out.push({ key: `${i}-${m.method}-${cond}`, pokemon: e.pokemon, level, method: m.method, cond, rate, special });
          }
        }
      }
    });
  }
  return out;
}

/** The place page's encounter table: stacks into one card per row on phones (publicMaps.css). */
export function EncounterTable({
  caption,
  rows,
  norates,
  tagOf,
  onLog,
}: {
  caption: string;
  rows: ParsedEncounter[];
  norates: boolean;
  tagOf: (pokemon: string) => string | undefined;
  /** Each row is pressable and asks the visitor to make an account. */
  onLog: (pokemon: string) => void;
}) {
  return (
    <table className="public-enc-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Pokémon</th>
          <th scope="col">Method</th>
          <th scope="col">Levels</th>
          {!norates && <th scope="col">Rate</th>}
          <th scope="col">Conditions</th>
        </tr>
      </thead>
      <tbody>
        {lines(rows).map((l) => {
          const icon = getEncounterMethodIcon(l.method);
          const condIcon = l.cond && !l.special ? getConditionIcon(l.cond) : null;
          const tag = tagOf(l.pokemon);
          return (
            <tr key={l.key} className="public-enc-row">
              <th scope="row" className="public-enc-mon">
                {/* an empty button laid over the whole row, so hovering and clicking anywhere on it logs */}
                <button type="button" className="public-enc-hit" aria-label={`Log ${l.pokemon}`} onClick={() => onLog(l.pokemon)} />
                <img src={getPokemonSpritePath(l.pokemon)} alt="" loading="lazy" width={40} height={40} />
                <span className="public-enc-name">{l.pokemon}</span>
                {tag && <span className="place-row-tag">{tag}</span>}
              </th>
              <td data-label="Method">
                <span className="public-enc-method">
                  {icon && <img src={icon} alt="" width={20} height={20} />}
                  {titleCase(l.method)}
                </span>
              </td>
              <td data-label="Levels">{l.level ?? '–'}</td>
              {!norates && <td data-label="Rate">{l.rate > 0 ? `${l.rate}%` : '–'}</td>}
              <td data-label="Conditions">
                {l.cond ? (
                  <span className="public-enc-method">
                    {condIcon && <img src={condIcon} alt="" width={18} height={18} />}
                    {sentenceCase(l.special ? l.cond : formatConditionLabel(l.cond, l.method))}
                  </span>
                ) : (
                  '–'
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
