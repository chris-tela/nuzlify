// Type and verdict badges for the guides' starter cards. Types use the same
// PokemonTypeBadge pills as the trainer cards, at the trainer-card size; the
// verdict badges copy that pill (solid colour, uppercase, shadow) and add a
// small HP bar for the tier.
import { PokemonTypeBadge } from '../../components/PokemonTypeBadge';

/** Same size as the type pills on TrainerCard. */
const PILL = { fontSize: '0.65rem', padding: '3px 8px', borderRadius: '5px' };

export function StarterTypes({ types }: { types: string[] }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
      {types.map((type) => <PokemonTypeBadge key={type} type={type} style={PILL} />)}
    </div>
  );
}

/** The badge shows an HP bar: the better the pick, the fuller the bar. */
const STARTER_VERDICTS = {
  Recommended: { color: '#16A34A', hp: 100 },
  Strong: { color: '#2563EB', hp: 75 },
  Solid: { color: '#0D9488', hp: 50 },
  Challenging: { color: '#EA580C', hp: 20 },
} satisfies Record<string, { color: string; hp: number }>;

export type StarterVerdictName = keyof typeof STARTER_VERDICTS;

export function StarterVerdict({ verdict }: { verdict: StarterVerdictName }) {
  const { color, hp } = STARTER_VERDICTS[verdict];
  return (
    <span style={{
      ...PILL,
      display: 'inline-flex',
      alignItems: 'center',
      gap: '5px',
      marginBottom: '8px',
      backgroundColor: color,
      color: 'var(--color-text-white)',
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '0.5px',
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
      lineHeight: 1.2,
    }}>
      <span aria-hidden="true" style={{ width: 26, height: 7, padding: 1, boxSizing: 'border-box', borderRadius: 2, backgroundColor: 'rgba(0, 0, 0, 0.35)', flexShrink: 0 }}>
        <span style={{ display: 'block', width: `${hp}%`, height: '100%', borderRadius: 1, backgroundColor: '#fff' }} />
      </span>
      {verdict}
    </span>
  );
}
