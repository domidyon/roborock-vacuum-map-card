import { describe, expect, it } from 'vitest';
import { clearBackground, findBackground, findHouse, fitTransform, measureMap, signatureOf, type Rgba } from './map-image';

const BLUE: Rgba = [19, 87, 148, 255];
const WALL: Rgba = [255, 255, 255, 255];

/** A width×height image filled with `fill`, with a `color` rectangle from (x0, y0) up to (x1, y1). */
function image(width: number, height: number, fill: Rgba, rect?: { x0: number; y0: number; x1: number; y1: number; color: Rgba }) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inside = rect && x >= rect.x0 && x < rect.x1 && y >= rect.y0 && y < rect.y1;
      data.set(inside ? rect.color : fill, (y * width + x) * 4);
    }
  }
  return data;
}

describe('map image touch-ups', () => {
  it('reads the background from the border, whatever its colour', () => {
    expect(findBackground(image(40, 40, BLUE, { x0: 10, y0: 10, x1: 30, y1: 30, color: WALL }), 40, 40)).toEqual(BLUE);
    expect(findBackground(image(40, 40, [30, 30, 30, 255]), 40, 40)).toEqual([30, 30, 30, 255]);
  });

  it('finds where the house is', () => {
    const data = image(100, 100, BLUE, { x0: 20, y0: 40, x1: 60, y1: 80, color: WALL });
    const box = findHouse(data, 100, 100, BLUE, 4)!;
    expect(box.x0).toBeCloseTo(0.2);
    expect(box.y0).toBeCloseTo(0.4);
    expect(box.x1).toBeGreaterThanOrEqual(0.6);
    expect(box.y1).toBeGreaterThanOrEqual(0.8);
    expect(findHouse(image(20, 20, BLUE), 20, 20, BLUE)).toBeUndefined();
  });

  it('treats an already-transparent border as no background, so dark rooms still count as the house', () => {
    const data = image(100, 100, [0, 0, 0, 0], { x0: 30, y0: 30, x1: 70, y1: 70, color: [5, 5, 5, 255] });
    const { background, box } = measureMap(data, 100, 100);
    expect(background).toBeUndefined();
    expect(box?.x0).toBeCloseTo(0.32);
    expect(box?.x1).toBeGreaterThanOrEqual(0.7);
  });

  it('fingerprints the image bytes', () => {
    const a = new Uint8Array([1, 2, 3, 4]);
    expect(signatureOf(a)).toBe(signatureOf(new Uint8Array([1, 2, 3, 4])));
    expect(signatureOf(a)).not.toBe(signatureOf(new Uint8Array([1, 2, 3, 5])));
    expect(signatureOf(a)).not.toBe(signatureOf(new Uint8Array([1, 2, 3, 4, 0])));
  });

  it('makes only the background transparent', () => {
    const data = image(10, 10, BLUE, { x0: 2, y0: 2, x1: 5, y1: 5, color: WALL });
    clearBackground(data, BLUE);
    expect(data[3]).toBe(0);
    expect(data[(3 * 10 + 3) * 4 + 3]).toBe(255);
  });

  it('zooms onto the house, keeping the top free for the buttons', () => {
    const fit = fitTransform({ x0: 0.25, y0: 0.25, x1: 0.75, y1: 0.75 }, 400, 400, 56)!;
    expect(fit.transform).toMatch(/scale\(1\.\d+\)/);
    expect(fit.transformOrigin).toBe('200.0px 200.0px');
    expect(fit.scale).toBeGreaterThan(1);
    expect(fitTransform({ x0: 0, y0: 0, x1: 1, y1: 1 }, 400, 400)).toBeUndefined();
    expect(fitTransform({ x0: 0.45, y0: 0.45, x1: 0.46, y1: 0.46 }, 400, 400)!.scale).toBe(4);
  });
});
