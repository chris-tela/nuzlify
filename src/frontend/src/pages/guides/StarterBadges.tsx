// Type and verdict badges for the guides' starter cards. Types use the same
// PokemonTypeBadge pills as the trainer cards, at the trainer-card size; the
// verdict badges copy that pill (solid colour, uppercase, shadow) and add a
// small white icon for the tier.
import type { ReactNode } from 'react';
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

/** Five-pointed star centred in the 256 x 256 icon box. */
const STAR = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 === 0 ? 84 : 36;
  const a = (Math.PI / 5) * i - Math.PI / 2;
  return `${(128 + r * Math.cos(a)).toFixed(1)},${(136 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

const WHITE = { fill: '#fff' };
const STROKE = { fill: 'none', stroke: '#fff', strokeWidth: 26, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const STARTER_VERDICTS = {
  Recommended: { color: '#16A34A', glyph: <polygon points={STAR} style={WHITE} /> },
  Strong: { color: '#2563EB', glyph: <><path d="M78 142 L128 92 L178 142" style={STROKE} /><path d="M78 188 L128 138 L178 188" style={STROKE} /></> },
  Solid: { color: '#0D9488', glyph: <path d="M128 52 L190 76 V126 C190 166 164 192 128 206 C92 192 66 166 66 126 V76 Z" style={WHITE} /> },
  Challenging: { color: '#EA580C', glyph: <path d="M44 192 L106 92 L138 142 L160 110 L212 192 Z" style={WHITE} /> },
} satisfies Record<string, { color: string; glyph: ReactNode }>;

export type StarterVerdictName = keyof typeof STARTER_VERDICTS;

export function StarterVerdict({ verdict }: { verdict: StarterVerdictName }) {
  const { color, glyph } = STARTER_VERDICTS[verdict];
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
      <svg viewBox="40 40 176 176" width={11} height={11} aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
        {glyph}
      </svg>
      {verdict}
    </span>
  );
}
