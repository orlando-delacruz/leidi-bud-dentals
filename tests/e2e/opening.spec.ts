import { expect, test } from '@playwright/test';
import { gotoHydrated, waitForHydration } from '../helpers/browser.ts';

const opening = '[data-testid="opening"]';

test('plays on every page load and leaves the homepage usable', async ({ page }) => {
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator(opening)).toBeVisible();

  await expect(page.locator('html')).toHaveAttribute('data-opening', 'done', { timeout: 15_000 });
  await expect(page.locator(opening)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator(opening)).toBeVisible();
  await expect(page.locator(opening)).toHaveCount(0, { timeout: 15_000 });
  await page.getByTestId('booking-start').click();
  await expect(page).toHaveURL(/\/book/);
});

test('a key press skips it', async ({ page }) => {
  // Stop the clock on the animation, so only the skip can end it.
  await page.addInitScript(() => {
    document.addEventListener('animationstart', () => {
      if (document.documentElement.dataset.opening !== 'play') return;
      for (const animation of document.getAnimations()) animation.pause();
    });
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator(opening)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-opening', /skip|done/, {
    timeout: 2_000
  });
  await expect(page.locator(opening)).toHaveCount(0);
});

test('booking opens straight away and does not trigger it later', async ({ page }) => {
  await gotoHydrated(page, '/book');
  await expect(page.locator(opening)).toHaveCount(0);

  await page.getByRole('link', { name: 'Leidi Bud Dentals' }).first().click();
  await expect(page.getByTestId('booking-start').first()).toBeVisible();
  await expect(page.locator(opening)).toBeHidden();
});

test.describe('first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('asks for a language only after it ends', async ({ page }) => {
    await page.goto('/', { waitUntil: 'commit' });
    await waitForHydration(page);

    const both = await page.evaluate(
      () =>
        document.documentElement.dataset.opening === 'play' &&
        document.querySelector('dialog')?.open === true
    );
    expect(both).toBe(false);

    await expect(page.getByTestId('prompt-en')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(opening)).toHaveCount(0);
  });
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('goes straight to the homepage', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-opening', 'seen');
    await expect(page.locator(opening)).toBeHidden();
  });
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('still clears by itself', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(opening)).toBeHidden({ timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
