import type { LevelBasis } from '../utils/scaledLevels';

interface Props {
  basis: LevelBasis;
  teamLevel: number | null;
  onChange: (basis: LevelBasis) => void;
}

/** Picks the level that scaled trainers follow (utils/scaledLevels). */
export function ScaledLevelSwitch({ basis, teamLevel, onChange }: Props) {
  const options: { value: LevelBasis; label: string; disabled?: boolean }[] = [
    { value: 'team', label: teamLevel == null ? 'My highest level' : `My highest level (${teamLevel})`, disabled: teamLevel == null },
    { value: 'cap', label: 'Level cap − 1' },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span id="scaled-levels-label" style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>Boss levels based on</span>
      <div role="group" aria-labelledby="scaled-levels-label" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {options.map(({ value, label, disabled }) => {
          const active = basis === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(value)}
              style={{
                fontSize: '0.85rem',
                fontWeight: 600,
                padding: '6px 14px',
                borderRadius: '999px',
                border: '1px solid var(--color-border)',
                backgroundColor: active ? 'var(--color-pokemon-primary)' : 'transparent',
                color: active ? 'var(--color-text-white)' : 'var(--color-text-secondary)',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.5 : 1,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
      <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.8rem' }}>
        {teamLevel == null
          ? 'Add a Pokémon to your team to use its level.'
          : 'Many bosses scale with your highest level. Gym badge fights and most regular trainers have fixed levels, but Gym Leader rematches scale.'}
      </span>
    </div>
  );
}
