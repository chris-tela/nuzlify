import { useEffect, useState } from 'react';
import type { GenerationNum } from '@smogon/calc';
import { usePokemonInfo } from '@nuzlify/shared/hooks/usePokemon';
import { MoveSearchInput } from '../MoveSearchInput';
import { ItemSearchInput } from '../ItemSearchInput';
import { Nature } from '@nuzlify/shared/types/enums';
import type { TrainerPokemon } from '@nuzlify/shared/types/trainer';
import { readTrainerStat, type TrainerStatKey } from '@nuzlify/shared/utils/damageCalc';

interface TrainerPokemonEditModalProps {
  /** The pokemon as the trainer data has it, before any user edits. */
  original: TrainerPokemon;
  /** The pokemon with the user's current edits applied. */
  current: TrainerPokemon;
  gen: GenerationNum;
  gameName: string;
  onSave: (edited: TrainerPokemon) => void;
  onReset: () => void;
  onClose: () => void;
}

// Keys match what trainerToSmogon reads from trainer ivs/evs.
const STATS_MODERN: { key: TrainerStatKey; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'Atk' },
  { key: 'defense', label: 'Def' },
  { key: 'sp_attack', label: 'SpA' },
  { key: 'sp_defense', label: 'SpD' },
  { key: 'speed', label: 'Spe' },
];
const STATS_GEN12: { key: TrainerStatKey; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'Atk' },
  { key: 'defense', label: 'Def' },
  { key: 'sp_attack', label: 'Spc' },
  { key: 'speed', label: 'Spe' },
];

const normalize = (s: string) => s.trim().toLowerCase().replace(/[\s_]+/g, '-');
const titleCase = (s: string) => s.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

function fillStats(
  source: Record<string, number> | null | undefined,
  keys: { key: TrainerStatKey }[],
  fallback: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { key } of keys) out[key] = readTrainerStat(source, key) ?? fallback;
  return out;
}

export function TrainerPokemonEditModal({ original, current, gen, gameName, onSave, onReset, onClose }: TrainerPokemonEditModalProps) {
  const statKeys = gen <= 2 ? STATS_GEN12 : STATS_MODERN;
  const ivMax = gen <= 2 ? 15 : 31;
  const evMax = gen <= 2 ? 65535 : 252;
  // Same source and defaults trainerToSmogon uses (Gen 1-2 data stores DVs).
  const defaultIV = gen <= 2 ? 15 : 0;
  const ivSource = (p: TrainerPokemon) => p.ivs ?? (gen <= 2 ? p.dvs : null);

  const [levelInput, setLevelInput] = useState(String(current.level));
  const [nature, setNature] = useState(current.nature ?? '');
  const [ability, setAbility] = useState(current.ability ?? '');
  const [item, setItem] = useState(current.item ?? '');
  const [moves, setMoves] = useState<string[]>([...(current.moves ?? []), '', '', '', ''].slice(0, 4));
  const [ivs, setIvs] = useState(() => fillStats(ivSource(current), statKeys, defaultIV));
  const [evs, setEvs] = useState(() => fillStats(current.evs, statKeys, 0));
  const [error, setError] = useState<string | null>(null);

  const { data: info } = usePokemonInfo(original.poke_id ?? null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const level = parseInt(levelInput, 10);
  const levelInvalid = !(level >= 1 && level <= 100);
  const isEdited = current !== original;

  // Show the species' abilities, keeping the current one selectable even when
  // its spelling differs or the data lists an ability the species can't have.
  const abilityOptions = info?.abilities ?? [];
  const matchedAbility = abilityOptions.find(a => normalize(a) === normalize(ability));
  const abilityValue = matchedAbility ?? ability;

  const natureOptions: string[] = Object.values(Nature);
  if (nature && !natureOptions.includes(nature)) natureOptions.unshift(nature);

  const handleSave = () => {
    if (levelInvalid) { setError('Level must be between 1 and 100'); return; }
    const originalIvs = fillStats(ivSource(original), statKeys, defaultIV);
    const originalEvs = fillStats(original.evs, statKeys, 0);
    const ivsChanged = statKeys.some(({ key }) => ivs[key] !== originalIvs[key]);
    const evsChanged = statKeys.some(({ key }) => evs[key] !== originalEvs[key]);
    const cleanMoves = moves.filter(m => m.trim());
    onSave({
      ...original,
      level,
      nature: nature || null,
      ability: ability.trim() || null,
      item: item.trim() || null,
      moves: cleanMoves,
      // Keep the original object when untouched so no override is recorded.
      // Edited tables are written in full with long keys; ivs wins over dvs in the calc.
      ivs: ivsChanged ? ivs : original.ivs,
      evs: evsChanged ? evs : original.evs,
    });
  };

  const labelStyle = { display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 } as const;
  const sectionLabelStyle = { display: 'block', marginBottom: '8px', fontSize: '0.8rem', fontWeight: 600 } as const;

  const renderStatGrid = (
    values: Record<string, number>,
    setValues: (fn: (prev: Record<string, number>) => Record<string, number>) => void,
    max: number,
  ) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
      {statKeys.map(({ key, label }) => (
        <div key={key}>
          <label style={{ display: 'block', marginBottom: '2px', fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
            {label}
          </label>
          <input
            className="input"
            type="number"
            min={0}
            max={max}
            value={values[key]}
            onChange={e => {
              const n = Math.min(max, Math.max(0, Number(e.target.value) || 0));
              setValues(prev => ({ ...prev, [key]: n }));
            }}
            style={{ width: '100%' }}
          />
        </div>
      ))}
    </div>
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label={`Edit ${titleCase(original.name)}`}
        style={{ width: '100%', maxWidth: 'min(520px, calc(100% - 32px))', padding: '20px', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={e => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0, marginBottom: '4px', color: 'var(--color-text-primary)' }}>
          Edit {titleCase(original.name)}
        </h2>
        <p style={{ marginTop: 0, marginBottom: '16px', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
          Correct this trainer's data for your calcs.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '16px' }}>
          <div>
            <label htmlFor="tp-level" style={labelStyle}>Level</label>
            <input
              id="tp-level"
              className="input"
              type="number"
              min={1}
              max={100}
              value={levelInput}
              onChange={e => setLevelInput(e.target.value)}
              style={{ width: '100%', borderColor: levelInvalid ? '#F87171' : undefined }}
            />
          </div>
          {gen >= 3 && (
            <div>
              <label htmlFor="tp-nature" style={labelStyle}>Nature</label>
              <select id="tp-nature" className="input" value={nature} onChange={e => setNature(e.target.value)} style={{ width: '100%' }}>
                <option value="">None</option>
                {natureOptions.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          )}
          {gen >= 3 && (
            <div>
              <label htmlFor="tp-ability" style={labelStyle}>Ability</label>
              {abilityOptions.length > 0 ? (
                <select
                  id="tp-ability"
                  className="input"
                  value={abilityValue}
                  // Store display names ("Sand Rush") to match how trainer data spells abilities
                  onChange={e => setAbility(e.target.value && titleCase(normalize(e.target.value)))}
                  style={{ width: '100%' }}
                >
                  <option value="">None</option>
                  {!matchedAbility && ability && <option value={ability}>{titleCase(normalize(ability))}</option>}
                  {abilityOptions.map(a => <option key={a} value={a}>{titleCase(normalize(a))}</option>)}
                </select>
              ) : (
                <input id="tp-ability" className="input" type="text" value={ability} onChange={e => setAbility(e.target.value)} style={{ width: '100%' }} />
              )}
            </div>
          )}
          {gen >= 2 && (
            <div>
              <label style={labelStyle}>Held Item</label>
              <ItemSearchInput value={item} onChange={setItem} placeholder="Search item..." />
            </div>
          )}
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={sectionLabelStyle}>Moves</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
            {[0, 1, 2, 3].map(i => (
              <MoveSearchInput
                key={i}
                value={moves[i] ?? ''}
                onChange={slug => setMoves(prev => { const next = [...prev]; next[i] = slug; return next; })}
                generation={gen}
                gameName={gameName}
                placeholder={`Move ${i + 1}`}
                excludeNames={moves.filter((m, idx) => idx !== i && m)}
              />
            ))}
          </div>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={sectionLabelStyle}>{gen <= 2 ? 'DVs' : 'IVs'}</label>
          {renderStatGrid(ivs, setIvs, ivMax)}
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={sectionLabelStyle}>{gen <= 2 ? 'Stat Exp' : 'EVs'}</label>
          {renderStatGrid(evs, setEvs, evMax)}
        </div>

        {error && (
          <div style={{ marginBottom: '12px', padding: '10px', backgroundColor: '#FEE2E2', border: '1px solid #F87171', borderRadius: '8px', color: '#B91C1C', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onReset}
            disabled={!isEdited}
            style={{ fontSize: '0.85rem', padding: '8px 14px', opacity: isEdited ? 1 : 0.5 }}
            title="Restore the original trainer data for this Pokemon"
          >
            Reset to original
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSave} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}
