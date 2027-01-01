/**
 * Nuzlify wordmark: the name in Press Start 2P pixels with a purple 3D edge,
 * and the logo ball as the dot on the "i". The letters are drawn as shapes, so
 * they never flash in a fallback font, and they follow the theme's text color.
 */

// "Nuzlify" on the font's own pixel grid. The "i" has no dot: the ball is the dot.
const PIXELS = [
  '##...##...................###...............###........',
  '###..##....................##..............##..........',
  '####.##.##...##.#######....##.....###....######.##...##',
  '##.####.##...##....###.....##......##......##...##...##',
  '##..###.##...##...###......##......##......##...##...##',
  '##...##.##...##..###.......##......##......##....######',
  '##...##..######.#######..######..######....##........##',
  '.................................................#####.',
];

const RUNS = PIXELS.flatMap((row, y) =>
  [...row.matchAll(/#+/g)].map((run) => ({ x: run.index, y, w: run[0].length })),
);
const LETTERS = RUNS.map(({ x, y, w }) => `M${x} ${y}h${w}v1h${-w}z`).join('');
const EDGE = RUNS.map(({ x, y, w }) => `M${x} ${y}h${w}l1 1v1h${-w}l-1 -1z`).join('');

const VIEW_WIDTH = 56;
const VIEW_HEIGHT = 16.3;

interface WordmarkProps {
  /** Rendered width in px; the height follows. */
  width: number;
}

export function Wordmark({ width }: WordmarkProps) {
  return (
    <svg
      viewBox={`0 -7.3 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      width={width}
      height={(width * VIEW_HEIGHT) / VIEW_WIDTH}
      role="img"
      aria-label="Nuzlify"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <path d={EDGE} fill="#9333EA" />
      <path d={LETTERS} fill="var(--color-text-primary)" shapeRendering="crispEdges" />
      <image href="/logo.svg" x={32.73} y={-7.47} width={7.54} height={7.54} />
    </svg>
  );
}
