import type { CardBadge, CardMon, RunSummary } from './runSummary';
import { TROPHY_HEIGHT, TROPHY_WIDTH } from './trophy';

/** Width of the image in layout units; the height follows from the content. */
export const CARD_WIDTH = 1080;

export type CardFont = 'pixel' | 'body';
export type Measure = (text: string, size: number, font: CardFont) => number;

/** A palette entry (see palette.ts) or a Pokémon type. */
export type CardColor =
  | 'background' | 'text' | 'secondary' | 'card' | 'gold' | 'fainted'
  | 'title' | 'titleShadow' | 'titleBox' | 'titleRing'
  | `type-${string}`;

export type CardOp =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; radius: number; fill?: CardColor; stroke?: CardColor; lineWidth?: number }
  | { kind: 'image'; x: number; y: number; w: number; h: number; url: string | null; pixelated?: boolean; effect?: 'fainted' | 'unearned' }
  | { kind: 'trophy'; x: number; y: number; w: number; h: number }
  /** x is the left edge, centre or right edge, going by align; y is the top. */
  | { kind: 'text'; x: number; y: number; text: string; size: number; font: CardFont; color: CardColor; align: 'left' | 'center' | 'right'; shadow?: CardColor };

export interface CardLayout {
  height: number;
  ops: CardOp[];
}

const LOGO_URL = '/icon-192x192.png';
const BLOCK_GAP = 24;
/** Above this many, a group turns into a wall of sprites without nicknames. */
const NAMED_GROUP_MAX = 7;

/** Break text between words into at most maxLines, ending in "…" if it's cut. */
export function wrapText(text: string, maxWidth: number, width: (text: string) => number, maxLines = 2): string[] {
  const cut = (line: string) => {
    let kept = line;
    while (kept && width(`${kept.trimEnd()}…`) > maxWidth) kept = kept.slice(0, -1);
    return `${kept.trimEnd()}…`;
  };
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  while (words.length > 0 && lines.length < maxLines) {
    let line = words.shift()!;
    if (lines.length === maxLines - 1) {
      line = [line, ...words.splice(0)].join(' ');
    } else {
      while (words.length > 0 && width(`${line} ${words[0]}`) <= maxWidth) line += ` ${words.shift()}`;
    }
    lines.push(width(line) > maxWidth ? cut(line) : line);
  }
  return lines;
}

export function layoutCard(run: RunSummary, measure: Measure): CardLayout {
  const ops: CardOp[] = [];
  const wiped = run.outcome === 'wiped';
  const packed = Math.max(run.retired.length, run.fainted.length) > NAMED_GROUP_MAX;
  const pad = wiped ? 36 : 40;
  const inner = CARD_WIDTH - pad * 2;
  const middle = CARD_WIDTH / 2;
  let y = pad;

  type TextOp = Extract<CardOp, { kind: 'text' }>;
  const text = (op: Omit<TextOp, 'kind'>) => ops.push({ kind: 'text', ...op });
  /** Shrink one line to fit, then cut it if it still doesn't. */
  const fitted = (op: Omit<TextOp, 'kind'>, maxWidth: number, minSize: number) => {
    const natural = measure(op.text, op.size, op.font);
    const size = natural <= maxWidth ? op.size : Math.max(minSize, Math.floor((op.size * maxWidth) / natural));
    const [line] = wrapText(op.text, maxWidth, (t) => measure(t, size, op.font), 1);
    // Keep the shrunk text centred on the line it would have filled.
    if (line) text({ ...op, text: line, size, y: op.y + (op.size - size) / 2 });
  };

  const header = () => {
    ops.push({ kind: 'image', x: pad, y, w: 36, h: 36, url: LOGO_URL });
    text({ x: pad + 48, y: y + 8, text: 'Nuzlify', size: 20, font: 'pixel', color: 'text', align: 'left' });
    fitted({ x: CARD_WIDTH - pad, y: y + 6, text: run.gameTitle, size: 24, font: 'body', color: 'secondary', align: 'right' }, inner - 212, 12);
    y += 36 + BLOCK_GAP;
  };

  const titleBox = () => {
    const size = packed && !wiped ? 52 : 60;
    const subSize = packed && !wiped ? 18 : 20;
    const top = packed || wiped ? 30 : 32;
    const subTop = top + size * 1.1 + (wiped ? 16 : 18);
    const h = Math.round(subTop + subSize * 1.4 + (packed || wiped ? 24 : 26));
    ops.push({ kind: 'rect', x: pad, y, w: inner, h, radius: 12, fill: 'text' });
    ops.push({ kind: 'rect', x: pad + 4, y: y + 4, w: inner - 8, h: h - 8, radius: 8, fill: 'background' });
    ops.push({ kind: 'rect', x: pad + 8, y: y + 8, w: inner - 16, h: h - 16, radius: 4, fill: 'titleRing' });
    ops.push({ kind: 'rect', x: pad + 11, y: y + 11, w: inner - 22, h: h - 22, radius: 1, fill: 'titleBox' });
    text({ x: middle, y: y + top + size * 0.05, text: run.title, size, font: 'pixel', color: 'title', align: 'center', shadow: 'titleShadow' });
    fitted({ x: middle, y: y + subTop + subSize * 0.2, text: run.subtitle, size: subSize, font: 'pixel', color: 'text', align: 'center' }, inner - 60, 10);
    y += h + BLOCK_GAP;
  };

  const badgeBar = (badges: CardBadge[]) => {
    if (badges.length === 0) return;
    const room = inner - 80;
    const size = Math.min(58, Math.floor((room - 8 * (badges.length - 1)) / badges.length));
    const step = badges.length > 1 ? (room - size) / (badges.length - 1) : 0;
    ops.push({ kind: 'rect', x: pad, y, w: inner, h: size + 20, radius: 12, fill: 'card' });
    badges.forEach((badge, i) =>
      ops.push({ kind: 'image', x: pad + 40 + i * step, y: y + 10, w: size, h: size, url: badge.url, effect: badge.earned ? undefined : 'unearned' }));
    y += size + 20 + BLOCK_GAP;
  };

  const heading = (label: string, count: number, color: CardColor, gap: number) => {
    text({ x: pad, y: y + 4, text: label, size: 22, font: 'pixel', color, align: 'left' });
    text({ x: pad + measure(label, 22, 'pixel') + 14, y: y + 6, text: String(count), size: 24, font: 'body', color: 'secondary', align: 'left' });
    y += 31 + gap;
  };

  /** The trophy sits over the corner of the cell, so it never takes room of its own. */
  const trophy = (x: number, top: number, scale: number, label?: { size: number; gap: number }) => {
    const w = TROPHY_WIDTH * scale;
    const h = TROPHY_HEIGHT * scale;
    const labelWidth = label ? measure('MVP', label.size, 'pixel') : 0;
    const centre = x + Math.max(w, labelWidth) / 2;
    ops.push({ kind: 'trophy', x: centre - w / 2, y: top, w, h });
    if (label) text({ x: centre, y: top + h + label.gap, text: 'MVP', size: label.size, font: 'pixel', color: 'gold', align: 'center' });
  };

  // A packed wall has no nicknames, so the place is its only text: it's printed
  // bigger there, to stay readable on a phone.
  /** Wrap a place name, going a little smaller before cutting it. */
  const wrapPlace = (place: string, width: number, largest: number, maxLines: number) => {
    let size = largest;
    const wrap = () => wrapText(place, width, (t) => measure(t, size, 'body'), maxLines);
    let lines = wrap();
    while (size > 13 && lines.some((line) => line.endsWith('…'))) {
      size -= 1;
      lines = wrap();
    }
    return { lines, size };
  };

  const location = ({ lines, size }: { lines: string[]; size: number }, centre: number, top: number) =>
    lines.forEach((line, i) => text({ x: centre, y: top + size * (0.1 + 1.2 * i), text: line, size, font: 'body', color: 'secondary', align: 'center' }));

  const team = (mons: CardMon[]) => {
    if (mons.length === 0) return;
    heading(run.teamLabel, mons.length, 'text', wiped ? 10 : 12);
    const sprite = wiped ? 126 : packed ? 144 : 150;
    const margin = wiped || packed ? 10 : 14;
    const w = (inner - 28) / 3;
    const h = Math.round(margin * 2 + sprite + 6 + 28 + 6 + 21.6);
    mons.forEach((mon, i) => {
      const x = pad + (i % 3) * (w + 14);
      const top = y + Math.floor(i / 3) * (h + 14);
      const centre = x + w / 2;
      const nameTop = top + margin + sprite + 6;
      ops.push({ kind: 'rect', x: x + 1, y: top + 1, w: w - 2, h: h - 2, radius: 11, fill: 'card', stroke: mon.type ? `type-${mon.type}` : 'secondary', lineWidth: 2 });
      ops.push({ kind: 'image', x: centre - sprite / 2, y: top + margin, w: sprite, h: sprite, url: mon.sprite, pixelated: true });
      fitted({ x: centre, y: nameTop + 4, text: mon.name, size: 20, font: 'pixel', color: mon.isMvp ? 'gold' : 'text', align: 'center' }, w - 20, 10);
      location(wrapPlace(mon.caughtOn, w - 20, 18, 1), centre, nameTop + 34);
      if (mon.isMvp) trophy(x + 16, top + 12, wiped || packed ? 2.5 : 3, { size: 14, gap: 6 });
    });
    const rows = Math.ceil(mons.length / 3);
    y += rows * h + (rows - 1) * 14 + BLOCK_GAP;
  };

  const group = (label: string, mons: CardMon[], color: CardColor, effect?: 'fainted') => {
    if (mons.length === 0) return;
    heading(label, mons.length, color, 8);
    const named = mons.length <= NAMED_GROUP_MAX;
    const columns = named ? Math.max(6, mons.length) : mons.length <= 14 ? 7 : 10;
    const sprite = !named ? 84 : wiped ? 92 : 96;
    const gap = named ? 12 : 8;
    const w = (inner - gap * (columns - 1)) / columns;
    const textTop = sprite + 4 + (named ? 24 : 0);
    for (let start = 0; start < mons.length; start += columns) {
      const row = mons.slice(start, start + columns).map((mon) => ({
        mon,
        place: named ? wrapPlace(mon.caughtOn, w, 16, 2) : wrapPlace(mon.caughtOn.replace(/\bRoute (?=\d)/, 'Rt. '), w, 20, 2),
      }));
      row.forEach(({ mon, place }, i) => {
        const x = pad + i * (w + gap);
        const centre = x + w / 2;
        ops.push({ kind: 'image', x: centre - sprite / 2, y, w: sprite, h: sprite, url: mon.sprite, pixelated: true, effect });
        if (named) fitted({ x: centre, y: y + sprite + 7, text: mon.name, size: 14, font: 'pixel', color: mon.isMvp ? 'gold' : 'text', align: 'center' }, w, 8);
        location(place, centre, y + textTop);
        if (mon.isMvp) trophy(x, y + (named ? 6 : 2), 1.5, named ? { size: 11, gap: 3 } : undefined);
      });
      const textHeight = Math.max(...row.map(({ place }) => place.lines.length * place.size * 1.2));
      y += Math.round(textTop + textHeight) + (start + columns < mons.length ? 8 : 0);
    }
    y += BLOCK_GAP;
  };

  header();
  titleBox();
  badgeBar(run.badges);
  team(run.team);
  group('Retired', run.retired, 'text');
  group('Fainted', run.fainted, 'fainted', 'fainted');
  // Every block leaves a gap for the next one; the last has none.
  return { height: y - BLOCK_GAP + pad, ops };
}
