/**
 * Optional map image touch-ups:
 * - transparent background: the colour that fills the map's border (Roborock's solid blue by default)
 *   becomes transparent, so the map sits on the card's own background;
 * - fit to the house: the map image is mostly empty margin, so the part that has the house is measured
 *   and the map is zoomed to it.
 * The background colour is read from the image itself, so it works with any map colours.
 */

export type Rgba = [number, number, number, number];

/** The part of the image that has the house, as fractions of its width and height. */
export interface MapBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface MapImageResult {
  /** Object URL of the image with a transparent background (only when asked for and it worked). */
  url?: string;
  box?: MapBox;
  /** Fingerprint of the downloaded image, so an unchanged image is not worked on again. */
  signature?: string;
  /** The image could not be downloaded or read. */
  failed?: boolean;
  /** The image is the same as last time (`isUnchanged` said so): nothing was worked out. */
  unchanged?: boolean;
}

const TOLERANCE = 18;

const near = (data: ArrayLike<number>, i: number, color: Rgba) =>
  Math.abs(data[i] - color[0]) < TOLERANCE &&
  Math.abs(data[i + 1] - color[1]) < TOLERANCE &&
  Math.abs(data[i + 2] - color[2]) < TOLERANCE;

/** The background: the colour most of the image's border has (fully transparent pixels count as "already clear"). */
export function findBackground(data: ArrayLike<number>, width: number, height: number): Rgba | undefined {
  if (!width || !height) return undefined;
  const counts = new Map<string, { color: Rgba; n: number }>();
  const add = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    const color: Rgba = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    const key = color[3] < 10 ? 'clear' : color.join(',');
    const entry = counts.get(key) ?? { color, n: 0 };
    entry.n++;
    counts.set(key, entry);
  };
  const step = Math.max(1, Math.floor(Math.min(width, height) / 100));
  for (let x = 0; x < width; x += step) { add(x, 0); add(x, height - 1); }
  for (let y = 0; y < height; y += step) { add(0, y); add(width - 1, y); }
  let best: { color: Rgba; n: number } | undefined;
  for (const entry of counts.values()) if (!best || entry.n > best.n) best = entry;
  return best?.color;
}

/** Where the house is: every pixel that isn't background (or clear). Sampled every `step` pixels. */
export function findHouse(data: ArrayLike<number>, width: number, height: number, background: Rgba | undefined, step = 4): MapBox | undefined {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 10 || (background && near(data, i, background))) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return undefined;
  return { x0: x0 / width, y0: y0 / height, x1: Math.min(1, (x1 + step) / width), y1: Math.min(1, (y1 + step) / height) };
}

/** Makes every background-coloured pixel transparent. */
export function clearBackground(data: Uint8ClampedArray | number[], background: Rgba): void {
  for (let i = 0; i < data.length; i += 4) if (near(data, i, background)) data[i + 3] = 0;
}

/**
 * The CSS transform that zooms the map onto the house: centred, at most 4×, with `reserveTop` pixels kept free
 * at the top (the map's zoom and lock buttons sit there). Undefined when the house already fills the map.
 */
export function fitTransform(box: MapBox, width: number, height: number, reserveTop = 0): { transform: string; transformOrigin: string; scale: number } | undefined {
  if (!width || !height) return undefined;
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  if (bw <= 0 || bh <= 0) return undefined;
  const free = Math.max(0.5, (height - reserveTop) / height);
  const scale = Math.max(1, Math.min(4, Math.min(0.92 / bw, (0.92 * free) / bh)));
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  const targetY = (reserveTop + (height - reserveTop) / 2) / height;
  const dx = (0.5 - cx) * width, dy = (targetY - cy) * height;
  if (scale === 1 && Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return undefined;
  return {
    transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(3)})`,
    transformOrigin: `${(cx * width).toFixed(1)}px ${(cy * height).toFixed(1)}px`,
    scale,
  };
}

/**
 * The background colour and the house in one image. A border that is already transparent is no colour to
 * clear, and its RGB must not hide dark parts of the house, so it gives no background.
 */
export function measureMap(data: ArrayLike<number>, width: number, height: number): { background?: Rgba; box?: MapBox } {
  const found = findBackground(data, width, height);
  const background = found && found[3] >= 10 ? found : undefined;
  return { background, box: findHouse(data, width, height, background) };
}

/** FNV-1a fingerprint of the image bytes (cheap next to decoding and re-encoding the image). */
export function signatureOf(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) hash = Math.imul(hash ^ bytes[i], 0x01000193);
  return `${bytes.length}:${(hash >>> 0).toString(16)}`;
}

/**
 * Loads the map image once, then measures the house and, when asked, clears the background. Browser only.
 * `isUnchanged` gets the image's fingerprint first: when it says the image is the one already on screen,
 * nothing is decoded or re-encoded.
 */
export async function processMapImage(
  src: string,
  options: { transparent: boolean; isUnchanged?: (signature: string) => boolean },
): Promise<MapImageResult> {
  try {
    const response = await fetch(src, { credentials: 'same-origin' });
    if (!response.ok) return { failed: true };
    const blob = await response.blob();
    const signature = signatureOf(new Uint8Array(await blob.arrayBuffer()));
    if (options.isUnchanged?.(signature)) return { signature, unchanged: true };
    const bitmap = await createImageBitmap(blob);
    const { width, height } = bitmap;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { failed: true };
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const image = ctx.getImageData(0, 0, width, height);
    const { background, box } = measureMap(image.data, width, height);
    if (!options.transparent || !background) return { box, signature };
    clearBackground(image.data, background);
    ctx.putImageData(image, 0, 0);
    const cleared = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return { box, signature, url: cleared ? URL.createObjectURL(cleared) : undefined };
  } catch {
    return { failed: true };
  }
}
