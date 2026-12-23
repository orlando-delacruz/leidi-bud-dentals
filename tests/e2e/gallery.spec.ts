import { expect, test, type Locator } from '@playwright/test';
import { gotoHydrated } from '../helpers/browser.ts';

const FRONT = 'Close-up of a full smile after treatment';
const transform = (card: Locator) => card.evaluate((element) => element.style.transform);

test('the photo fan turns on its own, follows a swipe, and opens a photo', async ({ page }) => {
  // A "#" link skips the opening animation, which would otherwise take the swipe.
  await gotoHydrated(page, '/#gallery');
  const fan = page.getByRole('group', { name: 'Clinic photos' });
  const card = fan.getByRole('button', { name: FRONT });
  await fan.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);

  const start = await transform(card);
  await expect.poll(() => transform(card)).not.toBe(start);

  // A drag moves the fan and does not open a photo.
  const box = (await fan.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.8, y);
  const before = await transform(card);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, y, { steps: 5 });
  await page.mouse.up();
  expect(await transform(card)).not.toBe(before);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await card.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('img')).toHaveAccessibleName(FRONT);
  await dialog.getByRole('button', { name: 'Next photo' }).click();
  await expect(dialog.getByRole('img')).toHaveAccessibleName(/composite build-up/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('keeps the fan still', async ({ page }) => {
    await gotoHydrated(page, '/');
    const fan = page.getByRole('group', { name: 'Clinic photos' });
    await fan.scrollIntoViewIfNeeded();
    const card = fan.getByRole('button', { name: FRONT });
    const start = await transform(card);
    await page.waitForTimeout(800);
    expect(await transform(card)).toBe(start);
  });
});
