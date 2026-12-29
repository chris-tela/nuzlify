import { useState } from 'react';
import { useCalculateIVs, useSaveIVs } from '@nuzlify/shared/hooks/useIVCalculator';
import type { Pokemon, IVData, IVRangeValue } from '@nuzlify/shared/types/pokemon';
import { normalizeEVs, normalizeIVs } from '@nuzlify/shared/utils/ivEvFormat';

interface IVCalculatorTabProps {
  pokemon: Pokemon;
  gameFileId: number;
  system: 'iv' | 'dv';
  onClose: () => void;
}

const IV_STATS = ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed'];
const DV_STATS = ['hp', 'attack', 'defense', 'special', 'speed'];

const STAT_LABELS: Record<string, string> = {
  hp: 'HP', attack: 'Attack', defense: 'Defense',
  special_attack: 'Sp. Atk', special_defense: 'Sp. Def',
  speed: 'Speed', special: 'Special',
};

function getRatingColor(min: number | null, max: number | null, isDV: boolean): string {
  if (min === null || max === null) return '#888';
  const mid = (min + max) / 2;
  if (isDV) {
    if (mid >= 13) return '#4caf50';
    if (mid >= 7) return '#ffc107';
    if (mid >= 3) return '#ff9800';
    return '#ef5350';
  }
  if (mid >= 26) return '#4caf50';
  if (mid >= 11) return '#ffc107';
  if (mid >= 5) return '#ff9800';
  return '#ef5350';
}

function formatRange(val: IVRangeValue): string {
  if (val.min === null || val.max === null) return '—';
  if (val.min === val.max) return String(val.min);
  return `${val.min} – ${val.max}`;
}

function isAllExact(ivs: IVData | null | undefined): boolean {
  if (!ivs) return false;
  return Object.values(ivs.values).every(
    (v) => v.min !== null && v.min === v.max && v.min === v.pinned
  );
}

/**
 * Where the IVs came from — NOT whether they happen to be exact. Manually
 * entered values are exact too, so exactness alone can't tell them apart.
 * The save importer writes a flat {stat: number} dict; anything saved through
 * the API writes the structured {system, values} shape.
 */
function wasImportedFromSave(rawIvs: unknown): boolean {
  if (!rawIvs || typeof rawIvs !== 'object') return false;
  const record = rawIvs as Record<string, unknown>;
  if ('system' in record && 'values' in record) return false;
  return Object.values(record).some((v) => typeof v === 'number');
}

/** Gen 1-2 HP DV comes from the low bit of the other four (matches calc.derive_hp_dv). */
function deriveHpDV(ivs: IVData): number | null {
  const bit = (key: string) => {
    const v = ivs.values[key]?.pinned;
    return v === null || v === undefined ? null : v & 1;
  };
  const [atk, def, spd, spc] = ['attack', 'defense', 'speed', 'special'].map(bit);
  if (atk === null || def === null || spd === null || spc === null) return null;
  return (atk << 3) | (def << 2) | (spd << 1) | spc;
}

type Mode = 'view' | 'calculator' | 'manual';

export default function IVCalculatorTab({ pokemon, gameFileId, system, onClose }: IVCalculatorTabProps) {
  const stats = system === 'dv' ? DV_STATS : IV_STATS;
  const isDV = system === 'dv';
  const label = isDV ? 'DV' : 'IV';
  const maxPerStat = isDV ? 15 : 31;
  const existingIVs = normalizeIVs(pokemon.ivs, system);
  const allExact = isAllExact(existingIVs);
  const imported = wasImportedFromSave(pokemon.ivs);

  const [mode, setMode] = useState<Mode>(allExact ? 'view' : 'calculator');
  const [manualIVs, setManualIVs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    stats.forEach((s) => {
      const val = existingIVs?.values[s];
      const exact = val?.pinned ?? (val && val.min !== null && val.min === val.max ? val.min : null);
      init[s] = exact !== null && exact !== undefined ? String(exact) : '';
    });
    return init;
  });

  const [observedStats, setObservedStats] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    stats.forEach((s) => (init[s] = ''));
    return init;
  });
  const [evs, setEvs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    const savedEvs = normalizeEVs(pokemon.evs, system === 'dv' ? 'stat_exp' : 'ev')?.values;
    stats.forEach((s) => {
      const val = savedEvs?.[s];
      init[s] = val !== undefined ? String(val) : '0';
    });
    return init;
  });
  const [results, setResults] = useState<IVData | null>(existingIVs ?? null);

  const calcMutation = useCalculateIVs(gameFileId, pokemon.id);
  const saveMutation = useSaveIVs(gameFileId, pokemon.id);
  const [inputError, setInputError] = useState<string | null>(null);

  const handleCalculate = () => {
    setInputError(null);
    const observed: Record<string, number> = {};
    const evNums: Record<string, number> = {};
    let hasAnyObserved = false;
    for (const stat of stats) {
      const obsVal = parseInt(observedStats[stat], 10);
      if (!isNaN(obsVal) && obsVal > 0) {
        observed[stat] = obsVal;
        hasAnyObserved = true;
      }
      evNums[stat] = parseInt(evs[stat], 10) || 0;
    }
    if (!hasAnyObserved) {
      setInputError('Enter at least one observed stat before calculating.');
      return;
    }
    calcMutation.mutate(
      { observed_stats: observed, evs: evNums },
      {
        onSuccess: (data) => {
          // Merge new results with existing so unfilled stats keep their saved ranges
          const mergedValues = { ...(existingIVs?.values ?? {}), ...Object.fromEntries(
            Object.entries(data.values).filter(([key]) => observed[key] !== undefined)
          ) };
          const mergedData = { ...data, values: mergedValues };
          setResults(mergedData);
          // Only flag as invalid if user entered an observed stat but got no valid range
          const hasInvalid = Object.entries(data.values).some(
            ([key, v]) => v.min === null && observed[key] !== undefined
          );
          // Build save payload — merge new results with existing saved IVs
          const values: Record<string, IVRangeValue> = {};
          // Start with existing saved IVs so we don't wipe previously calculated stats
          if (existingIVs) {
            for (const [key, val] of Object.entries(existingIVs.values)) {
              values[key] = { min: val.min, max: val.max, pinned: val.pinned };
            }
          }
          for (const [key, val] of Object.entries(data.values)) {
            // Skip stats the user didn't fill in — keep existing saved value
            if (val.min === null && observed[key] === undefined) {
              continue;
            }
            if (val.min === null) {
              // User entered this stat but got no valid range
              values[key] = { min: null, max: null, pinned: null };
              continue;
            }
            // An exact value saved from the manual screen outranks a fresh range.
            const pin = existingIVs?.values[key]?.pinned ?? val.pinned ?? null;
            values[key] = {
              min: pin !== null ? pin : val.min,
              max: pin !== null ? pin : val.max,
              pinned: pin,
            };
          }
          // Always save whatever we have (valid stats saved, invalid ones stored as null)
          saveMutation.mutate({ values, evs: evNums }, {
            onSuccess: (saveData) => setResults(saveData.ivs),
            onError: () => setInputError('Failed to save IV data.'),
          });
          if (hasInvalid) {
            setInputError('Some stats had no valid range — check those inputs. Valid stats were still saved.');
          }
        },
      }
    );
  };

  const handleSaveManual = () => {
    setInputError(null);
    // Start from whatever is already saved so stats left blank keep their value.
    const values: Record<string, IVRangeValue> = {};
    if (existingIVs) {
      for (const [key, val] of Object.entries(existingIVs.values)) {
        values[key] = { min: val.min, max: val.max, pinned: val.pinned };
      }
    }
    let hasAny = false;
    for (const stat of stats) {
      const raw = manualIVs[stat]?.trim() ?? '';
      if (raw === '') continue;
      const val = parseInt(raw, 10);
      if (isNaN(val) || val < 0 || val > maxPerStat) {
        setInputError(`${STAT_LABELS[stat]} must be 0-${maxPerStat}.`);
        return;
      }
      values[stat] = { min: val, max: val, pinned: val };
      hasAny = true;
    }
    if (!hasAny) {
      setInputError(`Enter at least one exact ${label} before saving.`);
      return;
    }
    // No evs payload — the EV tab owns that field, don't clobber it from here.
    saveMutation.mutate({ values }, {
      onSuccess: (saveData) => { setResults(saveData.ivs); setInputError(null); },
      onError: () => setInputError(`Failed to save ${label} data.`),
    });
  };

  // Manual entry mode: exact values straight from PKHeX or a save file.
  if (mode === 'manual') {
    return (
      <div className="iv-calculator-tab">
        <p className="iv-instructions">
          Enter exact {label}s (0-{maxPerStat}). Leave a stat blank to keep its current value.
        </p>
        <table className="iv-table">
          <thead><tr><th>Stat</th><th>{label}</th></tr></thead>
          <tbody>
            {stats.map((stat) => (
              <tr key={stat}>
                <td>{STAT_LABELS[stat]}</td>
                <td>
                  <input type="number" className="iv-input" aria-label={`${STAT_LABELS[stat]} exact ${label}`}
                    value={manualIVs[stat]}
                    onChange={(e) => setManualIVs({ ...manualIVs, [stat]: e.target.value })}
                    min={0} max={maxPerStat} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="iv-actions">
          <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
          <button className="btn btn-outline" onClick={() => setMode(allExact ? 'view' : 'calculator')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Back</button>
          <button className="btn btn-primary" onClick={handleSaveManual} disabled={saveMutation.isPending} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </button>
        </div>
        {saveMutation.isSuccess && !inputError && <p className="iv-success">{label}s saved!</p>}
        {inputError && <p className="iv-error">{inputError}</p>}
      </div>
    );
  }

  if (mode === 'view' && allExact && !calcMutation.data) {
    return (
      <div className="iv-calculator-tab">
        {imported && (
          <div className="iv-import-banner">
            {label}s were automatically extracted from your save file. All values are exact.
          </div>
        )}
        <table className="iv-table">
          <thead><tr><th>Stat</th><th>{isDV ? 'DV' : 'IV'}</th><th>Rating</th></tr></thead>
          <tbody>
            {stats.map((stat) => {
              // A stat can be missing when only some were saved (e.g. the HP DV,
              // which players skip because it's derived).
              const derived = isDV && stat === 'hp' ? deriveHpDV(existingIVs!) : null;
              const value = existingIVs!.values[stat]?.pinned ?? derived;
              if (value === null || value === undefined) {
                return (
                  <tr key={stat}>
                    <td>{STAT_LABELS[stat]}</td>
                    <td style={{ fontWeight: 600 }}>—</td>
                    <td style={{ color: '#888' }}>Unknown</td>
                  </tr>
                );
              }
              const color = getRatingColor(value, value, isDV);
              const rating = isDV
                ? value >= 13 ? 'Great' : value >= 7 ? 'Decent' : value >= 3 ? 'OK' : 'Low'
                : value >= 26 ? 'Great' : value >= 11 ? 'Decent' : value >= 5 ? 'OK' : 'Low';
              return (
                <tr key={stat}>
                  <td>{STAT_LABELS[stat]}{derived !== null && <span className="iv-derived"> (derived)</span>}</td>
                  <td style={{ fontWeight: 600 }}>{value}</td>
                  <td style={{ color }}>{rating}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="iv-actions">
          <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
          <button className="btn btn-outline" onClick={() => setMode('manual')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Edit</button>
          <button className="btn btn-outline" onClick={() => setMode('calculator')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Calculator</button>
        </div>
      </div>
    );
  }

  return (
    <div className="iv-calculator-tab">
      {isDV && (
        <div className="iv-info-banner">
          Gen 1-2 uses DVs (0-15). HP is derived from the other four DVs. Special covers both Sp.Atk and Sp.Def.
        </div>
      )}
      {!isDV && (
        <p className="iv-instructions">
          Enter stats from your in-game summary screen and any known EVs. Hit Calculate to find possible IV ranges.
        </p>
      )}
      <table className="iv-table">
        <thead><tr><th>Stat</th><th>Observed</th><th>{isDV ? 'Stat Exp' : 'EVs'}</th><th>{isDV ? 'DV Range' : 'IV Range'}</th></tr></thead>
        <tbody>
          {stats.map((stat) => {
            const resultVal = results?.values[stat];
            const color = resultVal ? getRatingColor(resultVal.min, resultVal.max, isDV) : undefined;
            return (
              <tr key={stat}>
                <td>{STAT_LABELS[stat]}{isDV && stat === 'hp' && <span className="iv-derived"> (derived)</span>}</td>
                <td><input type="number" className="iv-input" aria-label={`${STAT_LABELS[stat]} observed stat`} value={observedStats[stat]} onChange={(e) => setObservedStats({ ...observedStats, [stat]: e.target.value })} min={1} /></td>
                {/* tabIndex -1 keeps Tab walking down the Observed column; EVs stay
                    click-editable here and have their own dedicated EV tab. */}
                <td><input type="number" className="iv-input" tabIndex={-1} aria-label={`${STAT_LABELS[stat]} EVs`} value={evs[stat]} onChange={(e) => setEvs({ ...evs, [stat]: e.target.value })} min={0} /></td>
                <td>{resultVal && <span className="iv-range" style={{ color, borderColor: color }}>{formatRange(resultVal)}</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="iv-actions">
        <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
        <button className="btn btn-outline" onClick={() => setMode('manual')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Enter exact values</button>
        <button className="btn btn-primary" onClick={handleCalculate} disabled={calcMutation.isPending || saveMutation.isPending} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>{calcMutation.isPending || saveMutation.isPending ? 'Calculating...' : 'Calculate'}</button>
      </div>
      {saveMutation.isSuccess && !inputError && <p className="iv-success">IVs saved!</p>}
      {inputError && <p className="iv-error">{inputError}</p>}
      {calcMutation.isError && <p className="iv-error">Calculation failed. Check your inputs.</p>}
    </div>
  );
}
