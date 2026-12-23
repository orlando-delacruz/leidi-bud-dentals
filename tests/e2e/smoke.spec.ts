import { expect, test } from '@playwright/test';

test('serves the scaffold page', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('link', { name: 'Leidi Bud Dentals' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 247, 243)');
});

test.describe('first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('shows English and asks for a language once', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.getByTestId('prompt-tl').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'tl');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hydrated', 'true');
    await expect(page.getByTestId('prompt-tl')).toBeHidden();
  });
});

test('footer links open the draft privacy and terms pages', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();

  await page.goto('/terms');
  await expect(page.getByRole('heading', { level: 1, name: 'Terms and conditions' })).toBeVisible();
});
