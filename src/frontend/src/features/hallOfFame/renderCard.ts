import { CARD_WIDTH, layoutCard, type CardColor, type CardFont, type CardOp, type Measure } from './cardLayout';
import { cardPalette, type CardTheme } from './palette';
import type { RunSummary } from './runSummary';
import { TROPHY_COLORS, TROPHY_HEIGHT, TROPHY_PIXELS, TROPHY_WIDTH } from './trophy';

const FAMILY: Record<CardFont, string> = {
  pixel: "'Press Start 2P', 'Courier New', monospace",
  body: "'Space Grotesk', system-ui, sans-serif",
};
/** Where the letters' baseline sits below the top of the text, per font. */
const BASELINE: Record<CardFont, number> = { pixel: 1, body: 0.846 };
/** Phones refuse canvases much bigger than this. */
const MAX_PIXELS = 16_000_000;

type ImageOp = Extract<CardOp, { kind: 'image' }>;
type TextOp = Extract<CardOp, { kind: 'text' }>;

const fontOf = (size: number, font: CardFont) => `400 ${size}px ${FAMILY[font]}`;

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  return [canvas, ctx];
}

/** Resolves to null when the picture is missing, so one gap never costs the whole card. */
const loadImage = (url: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

/** Recolour pixel by pixel: Safari has no canvas filters. */
function withEffect(img: HTMLImageElement, effect: NonNullable<ImageOp['effect']>, theme: CardTheme): HTMLCanvasElement {
  // An SVG without a size reports 0 in some browsers.
  const [canvas, ctx] = makeCanvas(img.naturalWidth || 256, img.naturalHeight || 256);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  const dark = theme === 'dark';
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    const value = effect === 'fainted' ? gray * (dark ? 1.35 : 1) : dark ? 255 : 0;
    data[i] = data[i + 1] = data[i + 2] = value;
    data[i + 3] *= effect === 'fainted' ? (dark ? 0.8 : 0.6) : dark ? 0.16 : 0.14;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

function drawTrophy(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(TROPHY_WIDTH, TROPHY_HEIGHT);
  TROPHY_PIXELS.forEach((row, y) =>
    [...row].forEach((pixel, x) => {
      if (!(pixel in TROPHY_COLORS)) return;
      ctx.fillStyle = TROPHY_COLORS[pixel];
      ctx.fillRect(x, y, 1, 1);
    }));
  return canvas;
}

/** Draw the end-of-run card and return it as a PNG. */
export async function renderCard(run: RunSummary, theme: CardTheme): Promise<Blob> {
  const palette = cardPalette(theme, run.outcome === 'wiped');
  const rootStyle = getComputedStyle(document.documentElement);
  const color = (name: CardColor) =>
    name in palette ? palette[name as keyof typeof palette] : rootStyle.getPropertyValue(`--color-${name}`).trim() || palette.secondary;

  // Fonts first: the layout measures text with them. Offline they may be
  // missing, and the fallback fonts still make a readable card.
  const letters = JSON.stringify(run);
  await Promise.all(
    [fontOf(20, 'pixel'), fontOf(20, 'body')].map((font) => document.fonts.load(font, letters).catch(() => [])),
  );
  const [, ruler] = makeCanvas(1, 1);
  const measure: Measure = (text, size, font) => {
    ruler.font = fontOf(size, font);
    return ruler.measureText(text).width;
  };
  const { height, ops } = layoutCard(run, measure);

  const urls = [...new Set(ops.flatMap((op) => (op.kind === 'image' && op.url ? [op.url] : [])))];
  const images = new Map(await Promise.all(urls.map(async (url) => [url, await loadImage(url)] as const)));
  const trophy = drawTrophy();

  // Twice the size keeps text sharp when Reddit scales the picture.
  const scale = Math.min(2, Math.sqrt(MAX_PIXELS / (CARD_WIDTH * height)));
  const [canvas, ctx] = makeCanvas(Math.floor(CARD_WIDTH * scale), Math.floor(height * scale));
  ctx.scale(scale, scale);
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, CARD_WIDTH, height);

  const drawText = (op: TextOp) => {
    ctx.font = fontOf(op.size, op.font);
    ctx.textAlign = op.align;
    const baseline = op.y + op.size * BASELINE[op.font];
    if (op.shadow) {
      ctx.fillStyle = color(op.shadow);
      ctx.fillText(op.text, op.x + 5, baseline + 5);
    }
    ctx.fillStyle = color(op.color);
    ctx.fillText(op.text, op.x, baseline);
  };

  const drawImage = (op: ImageOp) => {
    const img = op.url ? images.get(op.url) : null;
    if (!img) {
      // No art: a plain dot, faint for a badge that wasn't earned.
      ctx.globalAlpha = op.effect === 'unearned' ? 0.16 : 0.5;
      ctx.fillStyle = palette.secondary;
      ctx.beginPath();
      ctx.arc(op.x + op.w / 2, op.y + op.h / 2, op.w / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }
    const source = op.effect ? withEffect(img, op.effect, theme) : img;
    const width = img.naturalWidth || 256;
    const tall = img.naturalHeight || 256;
    const fit = Math.min(op.w / width, op.h / tall);
    ctx.imageSmoothingEnabled = !op.pixelated;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, op.x + (op.w - width * fit) / 2, op.y + (op.h - tall * fit) / 2, width * fit, tall * fit);
  };

  for (const op of ops) {
    if (op.kind === 'text') drawText(op);
    else if (op.kind === 'image') drawImage(op);
    else if (op.kind === 'trophy') {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(trophy, op.x, op.y, op.w, op.h);
    } else {
      ctx.beginPath();
      ctx.roundRect(op.x, op.y, op.w, op.h, op.radius);
      if (op.fill) {
        ctx.fillStyle = color(op.fill);
        ctx.fill();
      }
      if (op.stroke) {
        ctx.strokeStyle = color(op.stroke);
        ctx.lineWidth = op.lineWidth ?? 1;
        ctx.stroke();
      }
    }
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not save the image'))), 'image/png'));
}
