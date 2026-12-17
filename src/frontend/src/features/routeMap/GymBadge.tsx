// Gym emblem: a shield with a star, drawn in a -1..1 box. Used on gym towns, in the key and in the place list.
const SHIELD = 'M0 -0.86L0.74 -0.58V0.02Q0.74 0.6 0 0.9Q-0.74 0.6 -0.74 0.02V-0.58Z';
const STAR =
  'M0 -0.34L0.088 -0.101L0.342 -0.091L0.143 0.066L0.212 0.311L0 0.17L-0.212 0.311L-0.143 0.066L-0.342 -0.091L-0.088 -0.101Z';

/** The emblem centred on (x, y), `size` map units tall. */
export function GymBadgeShape({ x = 0, y = 0, size = 2 }: { x?: number; y?: number; size?: number }) {
  const k = size / 2;
  return (
    <g className="gym-badge" transform={`translate(${x} ${y}) scale(${k})`} aria-hidden="true">
      <path d={SHIELD} className="gym-badge-shield" />
      <path d={STAR} className="gym-badge-star" />
    </g>
  );
}

/** The emblem as a small standalone icon (key, list). */
export function GymBadgeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="-1.05 -1.05 2.1 2.1" className={className} aria-hidden="true">
      <GymBadgeShape />
    </svg>
  );
}
