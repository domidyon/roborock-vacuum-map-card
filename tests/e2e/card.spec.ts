import { expect, test } from '@playwright/test';

test('selects multiple rooms and opens the job sheet', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.getByRole('button', { name: 'Hallway' }).click();
  await page.getByRole('button', { name: 'Configure job' }).click();
  await expect(page.getByRole('dialog')).toContainText('Kitchen · Hallway');
});

test('draws and starts a native Roborock zone with only Vacuum and Vac & Mop modes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Zone' }).click();
  const overlay = page.locator('svg.room-overlay');
  const box = await overlay.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width * 0.42, box!.y + box!.height * 0.32);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.7, box!.y + box!.height * 0.64, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('.zone-rectangle')).toBeVisible();
  await page.getByRole('button', { name: 'Configure job' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('tab', { name: 'Vacuum only' })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Vac & Mop' })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'AI SmartPlan' })).toHaveCount(0);
  await expect(dialog.getByRole('tab', { name: 'Vac followed by Mop' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__serviceCalls.some(
    (call) => call.domain === 'roborock' && call.service === 'set_vacuum_zoned_cleaning',
  ))).toBe(true);
  const calls = await page.evaluate(() => window.__serviceCalls);
  expect(calls.some((call) => call.data?.command === 'set_clean_repeat_times')).toBe(false);
});

test('mirrors the Roborock General modes and contextual controls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.getByRole('button', { name: 'Configure job' }).click();
  await expect(page.getByRole('tab', { name: 'AI SmartPlan' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Vac followed by Mop' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Vac & Mop' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Vacuum only' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Water flow' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Vac & Mop' }).click();
  await expect(page.getByRole('slider', { name: 'Water flow' })).toBeVisible();
  await page.getByRole('tab', { name: 'Vac followed by Mop' }).click();
  await expect(page.getByRole('slider', { name: 'Water flow' })).toHaveCount(0);
  await expect(page.getByRole('dialog')).not.toContainText('Suction');
  await expect(page.getByRole('dialog')).not.toContainText('Cleaning passes');
  await expect(page.getByRole('dialog')).not.toContainText('Mop route');
  await expect(page.getByRole('dialog')).not.toContainText('off raise main brush');
  await expect(page.getByRole('dialog')).not.toContainText('deep plus');
});

test('Entire upstairs includes every current room', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Upstairs' }).click();
  await page.getByRole('button', { name: 'Entire floor' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Office · Landing · Bedroom · Laundry');
  await expect(dialog.getByRole('tab', { name: 'AI SmartPlan' })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Vac followed by Mop' })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Vac & Mop' })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Vacuum only' })).toBeVisible();
});

test('sheets fit the card on a phone and stay a pop-up on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.getByRole('button', { name: 'Configure job' }).click();
  const mobileBox = (await page.getByRole('dialog').boundingBox())!;
  const mobileCard = (await page.locator('ha-card').first().boundingBox())!;
  expect(mobileBox.x).toBeGreaterThanOrEqual(0);
  expect(mobileBox.x + mobileBox.width).toBeLessThanOrEqual(390 + 1);
  // Inside the card and centred on it, even where the card is taller than the screen.
  expect(mobileBox.y).toBeGreaterThanOrEqual(mobileCard.y - 1);
  expect(mobileBox.y + mobileBox.height).toBeLessThanOrEqual(mobileCard.y + mobileCard.height + 1);
  expect(Math.abs(mobileBox.y + mobileBox.height / 2 - (mobileCard.y + mobileCard.height / 2))).toBeLessThan(2);

  await page.setViewportSize({ width: 1280, height: 900 });
  const card = (await page.locator('ha-card').first().boundingBox())!;
  const desktopBox = (await page.getByRole('dialog').boundingBox())!;
  expect(desktopBox.width).toBeLessThanOrEqual(560 + 1);
  expect(desktopBox.width).toBeLessThan(card.width);
  expect(Math.abs((desktopBox.x + desktopBox.width / 2) - (card.x + card.width / 2))).toBeLessThan(2);
});

test('renders against a dark Home Assistant theme', async ({ page }) => {
  await page.goto('/?theme=dark');
  const background = await page.locator('ha-card').evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).toBe('rgb(27, 29, 34)');
});

test('shows prerequisite errors rather than guessed hitboxes', async ({ page }) => {
  await page.goto('/?scenario=missing-calibration');
  await expect(page.getByRole('alert')).toContainText('Roborock Custom Map calibration is missing');
  await expect(page.locator('.room-hitbox')).toHaveCount(0);
});

test('opens dock controls, persists settings, and guards physical actions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dock station' }).click();
  const dialog = page.getByRole('dialog', { name: 'Dock station' });
  await expect(dialog).toContainText('Mop wash frequency');
  await expect(dialog).toContainText('Auto-empty');
  await page.getByRole('combobox', { name: 'Washing mode' }).selectOption('deep');
  const settingsCalls = await page.evaluate(() => window.__serviceCalls);
  expect(settingsCalls.some((call) => call.data?.command === 'set_wash_towel_mode')).toBe(true);

  page.once('dialog', (confirmation) => confirmation.dismiss());
  await page.getByRole('button', { name: /Empty/ }).click();
  const afterDismiss = await page.evaluate(() => window.__serviceCalls);
  expect(afterDismiss.some((call) => call.data?.command === 'app_start_collect_dust')).toBe(false);
});

test('retains the draft and never starts cleaning after a settings error', async ({ page }) => {
  await page.goto('/?scenario=service-error');
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.getByRole('button', { name: 'Configure job' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('set_fan_speed');
  await expect(page.getByRole('dialog')).toBeVisible();
  const calls = await page.evaluate(() => window.__serviceCalls);
  expect(calls.some((call) => call.service === 'clean_area')).toBe(false);
});

test('sheets open in the middle of the whole card and move with the card while the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/?view=element');
  const card = page.locator('roborock-vacuum-map-card');
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.getByRole('button', { name: 'Configure job' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(300); // the 0.2 s opening animation
  const cardBox = (await card.boundingBox())!;
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(cardBox.x);
  expect(box.x + box.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
  expect(box.y).toBeGreaterThanOrEqual(cardBox.y - 1);
  expect(box.y + box.height).toBeLessThanOrEqual(cardBox.y + cardBox.height + 1);
  // Centred on the whole card, wherever the page is scrolled.
  expect(Math.abs(box.y + box.height / 2 - (cardBox.y + cardBox.height / 2))).toBeLessThan(2);

  // The page keeps scrolling while a sheet is open, and the sheet stays in the same place on the
  // card: it moves with the card, not inside it.
  await page.waitForTimeout(300); // the 0.2 s opening animation
  const offset = async () => (await dialog.boundingBox())!.y - (await card.boundingBox())!.y;
  const before = await page.evaluate(() => window.scrollY);
  const offsetBefore = await offset();
  await page.mouse.move(100, 400);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
  expect(Math.abs((await offset()) - offsetBefore)).toBeLessThan(1);

  await page.getByRole('button', { name: 'Back' }).click();
  await expect(dialog).toBeHidden();
});

test('opening and closing a sheet does not scroll the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/?view=element');
  await page.getByRole('button', { name: 'Kitchen' }).click();
  // Clicked without Playwright scrolling the button into view first, as a tap would.
  const before = await page.evaluate(() => window.scrollY);
  await page.getByRole('button', { name: 'Configure job' }).dispatchEvent('click');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await page.getByRole('button', { name: 'Back' }).dispatchEvent('click');
  await expect(dialog).toBeHidden();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('empty, wash and dry are three tiles in one row on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Dock station' }).click();
  const tiles = page.locator('.dock-actions > button');
  await expect(tiles).toHaveCount(3);
  const boxes = await tiles.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
  expect(new Set(boxes.map(Math.round)).size).toBe(1);
});

test('status lines in the robot sheet stay on one line on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Robot', exact: true }).click();
  const rows = page.locator('.robot-stat-row');
  expect(await rows.count()).toBeGreaterThan(0);
  const shapes = await rows.evaluateAll((items) => items.map((item) => {
    const [label, value] = [item.children[0], item.children[1]].map((child) => child.getBoundingClientRect());
    return { sameLine: Math.abs(label.top + label.height / 2 - (value.top + value.height / 2)) < 2, height: item.getBoundingClientRect().height };
  }));
  for (const shape of shapes) {
    expect(shape.sameLine).toBe(true);
    expect(shape.height).toBeLessThan(40);
  }
});

test('the card keeps its layers to itself, below a dashboard bar', async ({ page }) => {
  await page.goto('/?view=element');
  const isolation = await page.locator('roborock-vacuum-map-card').evaluate((element) => getComputedStyle(element).isolation);
  expect(isolation).toBe('isolate');
});


test('a sheet opens in the same place on the card wherever the page is scrolled', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.goto('/?view=element');
  const card = page.locator('roborock-vacuum-map-card');
  const offsets: number[] = [];
  for (const scroll of [0, 400]) {
    await page.evaluate((y) => window.scrollTo(0, y), scroll);
    await page.getByRole('button', { name: 'Dock station' }).dispatchEvent('click');
    const dialog = page.getByRole('dialog', { name: 'Dock station' });
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    offsets.push((await dialog.boundingBox())!.y - (await card.boundingBox())!.y);
    await page.getByRole('button', { name: 'Back' }).dispatchEvent('click');
    await expect(dialog).toBeHidden();
  }
  expect(Math.abs(offsets[0] - offsets[1])).toBeLessThan(1);
});
