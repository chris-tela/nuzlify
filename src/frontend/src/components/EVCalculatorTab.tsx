import { useState } from 'react';
import { useCalculateEVs, useSaveEVs } from '../hooks/useEVCalculator';
import { getErrorDetail } from '../utils/errorHandler';
import type { Pokemon, EVData, IVData } from '../types/pokemon';
import { normalizeEVs, normalizeIVs } from '../utils/ivEvFormat';

interface EVCalculatorTabProps {
  pokemon: Pokemon;
  gameFileId: number;
  system: 'ev' | 'stat_exp';
  onClose: () => void;
}

const EV_STATS = ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed'];
const STAT_EXP_STATS = ['hp', 'attack', 'defense', 'special', 'speed'];

const STAT_LABELS: Record<string, string> = {
  hp: 'HP', attack: 'Attack', defense: 'Defense',
  special_attack: 'Sp. Atk', special_defense: 'Sp. Def',
  speed: 'Speed', special: 'Special',
};

function getEVRatingColor(value: number, isStatExp: boolean): string {
  if (isStatExp) {
    if (value >= 50000) return '#4caf50';
    if (value >= 20000) return '#ffc107';
    if (value > 0) return '#ff9800';
    return '#888';
  }
  if (value >= 252) return '#4caf50';
  if (value >= 128) return '#ffc107';
  if (value > 0) return '#ff9800';
  return '#888';
}

function hasImportedEVs(evs: EVData | null, ivs: IVData | null): boolean {
  if (!evs || !ivs) return false;
  return Object.values(ivs.values).every(
    (v) => v.min !== null && v.min === v.max && v.min === v.pinned
  );
}

type Mode = 'view' | 'calculator' | 'manual';

export default function EVCalculatorTab({ pokemon, gameFileId, system, onClose }: EVCalculatorTabProps) {
  const stats = system === 'stat_exp' ? STAT_EXP_STATS : EV_STATS;
  const isStatExp = system === 'stat_exp';
  const existingEVs = normalizeEVs(pokemon.evs, system);
  const normalizedIVs = normalizeIVs(pokemon.ivs, isStatExp ? 'dv' : 'iv');
  const label = isStatExp ? 'Stat Exp' : 'EVs';
  const maxPerStat = isStatExp ? 65535 : 252;

  const imported = hasImportedEVs(existingEVs, normalizedIVs);
  const [mode, setMode] = useState<Mode>(imported ? 'view' : (existingEVs ? 'view' : 'manual'));

  const [manualEvs, setManualEvs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    stats.forEach((s) => {
      const val = existingEVs?.values[s];
      init[s] = val !== undefined ? String(val) : '0';
    });
    return init;
  });

  const [observedStats, setObservedStats] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    stats.forEach((s) => (init[s] = ''));
    return init;
  });
  const [ivInputs, setIvInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    stats.forEach((s) => {
      const iv = normalizedIVs?.values[s];
      if (iv && iv.pinned !== null && iv.pinned !== undefined) {
        init[s] = String(iv.pinned);
      } else {
        init[s] = '';
      }
    });
    return init;
  });
  const [calcResults, setCalcResults] = useState<Record<string, number> | null>(null);

  const calcMutation = useCalculateEVs(gameFileId, pokemon.id);
  const saveMutation = useSaveEVs(gameFileId, pokemon.id);
  const [inputError, setInputError] = useState<string | null>(null);

  const hasSavedIVs = normalizedIVs && Object.values(normalizedIVs.values).some(
    (v) => v.pinned !== null && v.pinned !== undefined
  );

  const totalEVs = Object.values(manualEvs).reduce((sum, v) => sum + (parseInt(v, 10) || 0), 0);
  const overCap = !isStatExp && totalEVs > 510;

  const handleCalculate = () => {
    setInputError(null);
    const observed: Record<string, number> = {};
    const ivNums: Record<string, number> = {};
    for (const stat of stats) {
      const obsVal = parseInt(observedStats[stat], 10);
      if (isNaN(obsVal) || obsVal <= 0) {
        setInputError('Enter all observed stats before calculating.');
        return;
      }
      observed[stat] = obsVal;
      const ivVal = parseInt(ivInputs[stat], 10);
      if (isNaN(ivVal)) {
        setInputError(`Enter ${isStatExp ? 'DV' : 'IV'} for ${STAT_LABELS[stat]}.`);
        return;
      }
      ivNums[stat] = ivVal;
    }
    setCalcResults(null);
    calcMutation.mutate(
      { observed_stats: observed, ivs: ivNums },
      {
        onSuccess: (data) => {
          setCalcResults(data.values);
        },
      }
    );
  };

  const handleSaveManual = () => {
    setInputError(null);
    if (overCap) {
      setInputError('Total EVs cannot exceed 510.');
      return;
    }
    const values: Record<string, number> = {};
    for (const stat of stats) {
      const val = parseInt(manualEvs[stat], 10) || 0;
      if (val < 0 || val > maxPerStat) {
        setInputError(`${STAT_LABELS[stat]} must be 0-${maxPerStat}.`);
        return;
      }
      values[stat] = val;
    }
    saveMutation.mutate(
      { system, values },
      {
        onSuccess: () => setInputError(null),
        onError: () => setInputError('Failed to save EV data.'),
      }
    );
  };

  const handleSaveCalcResults = () => {
    if (!calcResults) return;
    saveMutation.mutate(
      { system, values: calcResults },
      {
        onSuccess: () => setInputError(null),
        onError: () => setInputError('Failed to save EV data.'),
      }
    );
  };

  // View mode: show saved/imported EVs
  if (mode === 'view' && existingEVs) {
    return (
      <div className="iv-calculator-tab">
        <table className="iv-table">
          <thead><tr><th>Stat</th><th>{label}</th></tr></thead>
          <tbody>
            {stats.map((stat) => {
              const val = existingEVs.values[stat] ?? 0;
              const color = getEVRatingColor(val, isStatExp);
              return (
                <tr key={stat}>
                  <td>{STAT_LABELS[stat]}</td>
                  <td style={{ fontWeight: 600, color }}>{val}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!isStatExp && (
          <p style={{ fontSize: '0.8rem', color: '#888', margin: '8px 0' }}>
            Total: {Object.values(existingEVs.values).reduce((s, v) => s + (v ?? 0), 0)} / 510
          </p>
        )}
        <div className="iv-actions">
          <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
          <button className="btn btn-outline" onClick={() => setMode('manual')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Edit</button>
          <button className="btn btn-outline" onClick={() => setMode('calculator')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Calculator</button>
        </div>
      </div>
    );
  }

  // Calculator mode
  if (mode === 'calculator') {
    return (
      <div className="iv-calculator-tab">
        {!hasSavedIVs && (
          <div className="iv-info-banner">
            Save {isStatExp ? 'DVs' : 'IVs'} first to auto-fill, or enter them manually below.
          </div>
        )}
        <table className="iv-table">
          <thead>
            <tr>
              <th>Stat</th>
              <th>Observed</th>
              <th>{isStatExp ? 'DV' : 'IV'}</th>
              <th>{label} Result</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((stat) => {
              const ivReadOnly = !!(normalizedIVs?.values[stat]?.pinned !== null && normalizedIVs?.values[stat]?.pinned !== undefined);
              return (
                <tr key={stat}>
                  <td>{STAT_LABELS[stat]}</td>
                  <td><input type="number" className="iv-input" value={observedStats[stat]} onChange={(e) => setObservedStats({ ...observedStats, [stat]: e.target.value })} min={1} /></td>
                  <td><input type="number" className="iv-input" value={ivInputs[stat]} onChange={(e) => { if (!ivReadOnly) setIvInputs({ ...ivInputs, [stat]: e.target.value }); }} min={0} readOnly={ivReadOnly} style={ivReadOnly ? { opacity: 0.7 } : undefined} /></td>
                  <td>{calcResults && <span className="iv-range" style={{ color: getEVRatingColor(calcResults[stat] ?? 0, isStatExp) }}>{calcResults[stat] ?? '—'}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="iv-actions">
          <button className="btn btn-outline" onClick={() => setMode(existingEVs ? 'view' : 'manual')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Back</button>
          <button className="btn btn-primary" onClick={handleCalculate} disabled={calcMutation.isPending} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>
            {calcMutation.isPending ? 'Calculating...' : 'Calculate'}
          </button>
          {calcResults && (
            <button className="btn btn-primary" onClick={handleSaveCalcResults} disabled={saveMutation.isPending} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </button>
          )}
        </div>
        {saveMutation.isSuccess && !inputError && <p className="iv-success">{label} saved!</p>}
        {inputError && <p className="iv-error">{inputError}</p>}
        {calcMutation.isError && <p className="iv-error" role="alert">{getErrorDetail(calcMutation.error) ?? 'Calculation failed. Check your inputs.'}</p>}
      </div>
    );
  }

  // Manual entry mode (default for no existing EVs)
  return (
    <div className="iv-calculator-tab">
      <p className="iv-instructions">
        Enter known {label} values. {!isStatExp && 'Total cannot exceed 510.'}
      </p>
      <table className="iv-table">
        <thead><tr><th>Stat</th><th>{label}</th></tr></thead>
        <tbody>
          {stats.map((stat) => (
            <tr key={stat}>
              <td>{STAT_LABELS[stat]}</td>
              <td>
                <input type="number" className="iv-input" value={manualEvs[stat]}
                  onChange={(e) => setManualEvs({ ...manualEvs, [stat]: e.target.value })}
                  min={0} max={maxPerStat} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!isStatExp && (
        <p style={{ fontSize: '0.8rem', color: overCap ? '#ef5350' : '#888', margin: '8px 0' }}>
          Total: {totalEVs} / 510 {overCap && '— exceeds cap!'}
        </p>
      )}
      <div className="iv-actions">
        <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
        <button className="btn btn-outline" onClick={() => setMode('calculator')} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Calculator</button>
        <button className="btn btn-primary" onClick={handleSaveManual} disabled={saveMutation.isPending || overCap} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>
          {saveMutation.isPending ? 'Saving...' : 'Save'}
        </button>
      </div>
      {saveMutation.isSuccess && !inputError && <p className="iv-success">{label} saved!</p>}
      {inputError && <p className="iv-error">{inputError}</p>}
    </div>
  );
}
