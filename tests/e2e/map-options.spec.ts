import { expect, test } from '@playwright/test';

test('map_transparent and map_fit clear the background, zoom onto the house and never show another floor', async ({ page }) => {
  await page.goto('/?scenario=map-options');
  const img = page.locator('.map-image-wrap img');
  const wrap = page.locator('.map-image-wrap');
  await expect(img).toHaveAttribute('src', /^blob:/);
  await expect(img).not.toHaveClass(/pending/);
  await expect(wrap).toHaveAttribute('style', /scale\(/);
  await expect(page.locator('.map-shell')).toHaveClass(/transparent/);

  // The border of the processed image is transparent, the house is not.
  const alpha = await img.evaluate(async (element: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = element.naturalWidth;
    canvas.height = element.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(element, 0, 0);
    return { border: ctx.getImageData(5, 5, 1, 1).data[3], house: ctx.getImageData(500, 400, 1, 1).data[3] };
  });
  expect(alpha).toEqual({ border: 0, house: 255 });

  // Switching floors never shows the downstairs result on the upstairs map.
  const downstairs = await img.getAttribute('src');
  const downstairsTransform = await wrap.evaluate((element) => element.style.transform);
  await img.evaluate((element, old) => {
    (window as unknown as { __staleSrc: boolean }).__staleSrc = false;
    // The alt text names the floor and changes in the same render as the floor.
    new MutationObserver(() => {
      if (element.getAttribute('alt')?.startsWith('Upstairs') && element.getAttribute('src') === old) (window as unknown as { __staleSrc: boolean }).__staleSrc = true;
    }).observe(element, { attributes: true, attributeFilter: ['src', 'alt'] });
  }, downstairs);
  await page.getByRole('tab', { name: 'Upstairs' }).click();
  await expect(img).toHaveAttribute('src', /^blob:/);
  await expect(img).not.toHaveAttribute('src', downstairs!);
  await expect.poll(() => wrap.evaluate((element) => element.style.transform)).not.toBe(downstairsTransform);
  expect(await page.evaluate(() => (window as unknown as { __staleSrc: boolean }).__staleSrc)).toBe(false);

  // Rooms are still selectable on the fitted map.
  await page.getByRole('tab', { name: 'Downstairs' }).click();
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await expect(page.getByRole('button', { name: 'Configure job' })).toBeVisible();
});
