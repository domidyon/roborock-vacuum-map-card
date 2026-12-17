import { expect, test, type Page } from '@playwright/test';

// #34: Zone mode can zoom and pan without losing (or redrawing) the zone.

const mapScale = (page: Page) => page.locator('.map-content').evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
const mapOffset = (page: Page) => page.locator('.map-content').evaluate((element) => {
  const matrix = new DOMMatrix(getComputedStyle(element).transform);
  return { x: matrix.e, y: matrix.f };
});
const zoneAttributes = (page: Page) => page.locator('.zone-rectangle').evaluate((element) =>
  ['x', 'y', 'width', 'height'].map((name) => Number(element.getAttribute(name))));

async function drawZone(page: Page, from: [number, number], to: [number, number]) {
  const box = (await page.locator('svg.room-overlay').boundingBox())!;
  await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('.zone-rectangle')).toBeVisible();
}

test('zooms with the buttons in Zone mode and keeps the zone on the same map spot', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Zone' }).click();
  await drawZone(page, [0.42, 0.32], [0.7, 0.64]);
  const before = await zoneAttributes(page);

  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(() => mapScale(page)).toBeGreaterThan(1.2);
  expect(await zoneAttributes(page)).toEqual(before);

  // Drawing while zoomed in maps to the zoomed map: a smaller drag on screen gives a smaller zone.
  await page.getByRole('button', { name: 'Clear zone' }).click();
  await expect(page.locator('.zone-rectangle')).toHaveCount(0);
  await drawZone(page, [0.45, 0.45], [0.55, 0.55]);
  const zoomed = await zoneAttributes(page);
  const overlay = (await page.locator('svg.room-overlay').boundingBox())!;
  const rect = (await page.locator('.zone-rectangle').boundingBox())!;
  expect(rect.width / overlay.width).toBeCloseTo(0.1, 1);
  expect(zoomed[2]).toBeLessThan(before[2]);

  await page.getByRole('button', { name: 'Zoom out' }).click();
  await page.getByRole('button', { name: 'Reset zoom' }).click();
  await expect.poll(() => mapScale(page)).toBeCloseTo(1, 2);
  expect(await zoneAttributes(page)).toEqual(zoomed);
});

test('Shift + drag pans the zoomed map in Zone mode without drawing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Zone' }).click();
  await drawZone(page, [0.42, 0.32], [0.7, 0.64]);
  const zone = await zoneAttributes(page);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(() => mapScale(page)).toBeGreaterThan(1.4);
  await page.waitForTimeout(400);
  const start = await mapOffset(page);

  const box = (await page.locator('svg.room-overlay').boundingBox())!;
  const shell = (await page.locator('.map-shell').boundingBox())!;
  const x = shell.x + shell.width * 0.5, y = shell.y + shell.height * 0.6;
  expect(x).toBeGreaterThan(box.x);
  await page.keyboard.down('Shift');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 40, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up('Shift');

  await expect.poll(async () => (await mapOffset(page)).x - start.x).toBeGreaterThan(30);
  expect(await zoneAttributes(page)).toEqual(zone);
});

test('a two-finger pinch zooms in Zone mode and leaves the zone alone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Zone' }).click();
  await drawZone(page, [0.42, 0.32], [0.7, 0.64]);
  const zone = await zoneAttributes(page);
  const shell = (await page.locator('.map-shell').boundingBox())!;
  const cx = shell.x + shell.width / 2, cy = shell.y + shell.height * 0.6;

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Array<[number, number]>) => cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(([x, y], id) => ({ x, y, id })),
  });
  // One finger lands first (it starts drawing), then the second turns it into a pinch.
  await touch('touchStart', [[cx - 20, cy]]);
  await touch('touchMove', [[cx - 22, cy]]);
  await touch('touchStart', [[cx - 22, cy], [cx + 20, cy]]);
  for (let step = 1; step <= 10; step += 1) {
    await touch('touchMove', [[cx - 22 - step * 8, cy], [cx + 20 + step * 8, cy]]);
  }
  await touch('touchEnd', []);

  await expect.poll(() => mapScale(page)).toBeGreaterThan(1.3);
  expect(await zoneAttributes(page)).toEqual(zone);
});

test('a plain mouse wheel over the Zone map scrolls the page instead of zooming', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Zone' }).click();
  const shell = (await page.locator('.map-shell').boundingBox())!;
  await page.mouse.move(shell.x + shell.width / 2, shell.y + shell.height / 2);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(300);
  expect(await mapScale(page)).toBeCloseTo(1, 2);

  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -300);
  await page.keyboard.up('Control');
  await expect.poll(() => mapScale(page)).toBeGreaterThan(1.05);
});
