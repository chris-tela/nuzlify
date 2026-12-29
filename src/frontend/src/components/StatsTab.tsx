import { usePokemonStats } from '@nuzlify/shared/hooks/usePokemonStats';
import type { Pokemon, StatSpreadValue } from '@nuzlify/shared/types/pokemon';

interface StatsTabProps {
  pokemon: Pokemon;
  gameFileId: number;
  onClose: () => void;
}

const STAT_LABELS: Record<string, string> = {
  hp: 'HP', attack: 'Attack', defense: 'Defense',
  special_attack: 'Sp. Atk', special_defense: 'Sp. Def',
  speed: 'Speed', special: 'Special',
};

const IV_ORDER = ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed'];
const DV_ORDER = ['hp', 'attack', 'defense', 'special', 'speed'];

function formatRange(low: number, high: number): string {
  return low === high ? String(low) : `${low} – ${high}`;
}

function NatureMark({ effect }: { effect: StatSpreadValue['nature_effect'] }) {
  if (effect === 'up') {
    return <span className="stat-nature-up" aria-label="boosted by nature">▲</span>;
  }
  if (effect === 'down') {
    return <span className="stat-nature-down" aria-label="reduced by nature">▼</span>;
  }
  return null;
}

export default function StatsTab({ pokemon, gameFileId, onClose }: StatsTabProps) {
  const { data, isLoading, isError } = usePokemonStats(gameFileId, pokemon.id);

  if (isLoading) {
    return (
      <div className="iv-calculator-tab">
        <p className="iv-instructions">Loading stats…</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="iv-calculator-tab">
        <p className="iv-error">Could not load stats.</p>
        <div className="iv-actions">
          <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Close</button>
        </div>
      </div>
    );
  }

  const isDV = data.system === 'dv';
  const order = (isDV ? DV_ORDER : IV_ORDER).filter((key) => data.values[key]);
  const anyRange = order.some(
    (key) => data.values[key].total_min !== data.values[key].total_max
  );

  return (
    <div className="iv-calculator-tab">
      <table className="iv-table">
        <thead>
          <tr>
            <th>Stat</th>
            <th>Base</th>
            <th>{isDV ? 'DV' : 'IV'}</th>
            <th>{isDV ? 'Stat Exp' : 'EV'}</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {order.map((key) => {
            const val = data.values[key];
            return (
              <tr key={key}>
                <td>{STAT_LABELS[key] ?? key}</td>
                <td>{val.base}</td>
                <td>{formatRange(val.iv_min, val.iv_max)}</td>
                <td>{val.ev}</td>
                <td style={{ fontWeight: 600 }}>
                  {formatRange(val.total_min, val.total_max)} <NatureMark effect={val.nature_effect} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="stat-meta">
        Level {data.level}{data.nature ? ` · ${data.nature}` : ''}
      </p>
      {anyRange && (
        <p className="stat-hint">
          Ranges shown where the {isDV ? 'DV' : 'IV'} isn't pinned yet. Narrow them on the {isDV ? 'DVs' : 'IVs'} tab.
        </p>
      )}
      <div className="iv-actions">
        <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Close</button>
      </div>
    </div>
  );
}
