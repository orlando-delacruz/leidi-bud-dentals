import { expect, test } from '@playwright/test';
import { gotoHydrated } from '../helpers/browser.ts';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('review cards open the whole review and close again', async ({ page }) => {
  await gotoHydrated(page, '/');
  const carousel = page.getByRole('group', { name: 'Patient reviews' });
  const open = carousel.getByRole('button', { name: /^Read full review/ });

  await open.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('napakakomportable ng experience.');

  await dialog.getByRole('button', { name: 'Next review' }).click();
  await expect(dialog).toContainText('your hands were so gentle');
  await dialog.getByRole('button', { name: 'Previous review' }).click();
  await expect(dialog).toContainText('napakakomportable ng experience.');

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();

  await open.click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
});
