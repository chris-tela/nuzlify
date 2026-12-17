// Spot badge glyphs from the map mock, drawn in a -1..1 box. Referenced as <use href="#rm-g-<kind>">.
const GLYPHS: Record<string, string> = {
  cave: `<path class="glyph-ink" d="M-0.62 0.6V0.02A0.62 0.62 0 0 1 0.62 0.02V0.6Z"/>`,
  lake: `<path class="glyph-line" d="M-0.62 -0.18q0.155 -0.22 0.31 0t0.31 0t0.31 0t0.31 0M-0.62 0.3q0.155 -0.22 0.31 0t0.31 0t0.31 0t0.31 0"/>`,
  forest: `<path class="glyph-ink" d="M0 -0.72L0.56 0.28H-0.56Z"/><rect class="glyph-ink" x="-0.12" y="0.2" width="0.24" height="0.44"/>`,
  landmark: `<path class="glyph-ink" d="M-0.55 0.62V-0.05L0 -0.62L0.55 -0.05V0.62Z"/>`,
  island: `<path class="glyph-ink" d="M-0.7 0.45Q0 -0.6 0.7 0.45Z"/>`,
  victory: `<path class="glyph-ink" d="M-0.42 -0.6H0.42V-0.22A0.42 0.42 0 0 1 -0.42 -0.22Z"/><path class="glyph-line" d="M-0.42 -0.46H-0.62V-0.32Q-0.62 -0.1 -0.36 -0.08M0.42 -0.46H0.62V-0.32Q0.62 -0.1 0.36 -0.08"/><rect class="glyph-ink" x="-0.08" y="0.1" width="0.16" height="0.28"/><rect class="glyph-ink" x="-0.36" y="0.36" width="0.72" height="0.22" rx="0.05"/>`,
  area: `<path class="glyph-line" d="M-0.35 0.65V-0.65"/><path class="glyph-ink" d="M-0.35 -0.65L0.6 -0.32L-0.35 0Z"/>`,
};

export const GLYPH_DEFS = Object.entries(GLYPHS)
  .map(([k, body]) => `<symbol id="rm-g-${k}" viewBox="-1 -1 2 2" overflow="visible">${body}</symbol>`)
  .join('');
