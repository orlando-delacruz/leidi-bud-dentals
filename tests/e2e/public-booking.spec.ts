import { expect, test, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { chooseSlot, chooseTime, isPhone, nextStep, sendRequest } from '../helpers/booking.ts';
import { gotoHydrated } from '../helpers/browser.ts';
import { cleanupClinic, resetClinic, type TestClinic } from '../helpers/clinic.ts';
import { createAdminClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { addDays, todayInManila } from '../helpers/time.ts';

/**
 * Public booking UI contract for T015/T016:
 * - `booking-start` opens /book.
 * - `locale-menu` opens the language dropdown; `locale-en` and `locale-tl` pick one.
 * - `booking-branch`, `booking-service`, `booking-date`, `booking-time`,
 *   `booking-name`, `booking-phone`, `booking-email` and `booking-submit`
 *   identify the booking controls.
 * - `booking-reference` and `booking-status` show the pending result.
 * - The `<html lang>` attribute follows the selected language.
 */
const clinic: TestClinic = {
  branchId: 'f0000000-0000-4000-8000-000000000001',
  serviceId: 'f0000000-0000-4000-8000-000000000002'
};

const branchName = 'Test Branch';
const serviceName = 'Test Cleaning';
const today = todayInManila();
const englishDate = addDays(today, 7);
const tagalogDate = addDays(today, 8);

async function chooseLanguage(page: Page, code: 'en' | 'tl'): Promise<void> {
  // The phone and wide headers each have a menu; only one shows.
  await page.getByTestId('locale-menu').filter({ visible: true }).click();
  await page.getByTestId(`locale-${code}`).filter({ visible: true }).click();
}

test.describe('public booking journey', () => {
  test.describe.configure({ timeout: 15_000 });
  test.skip(!hasSupabaseEnv, 'Local Supabase is required for the booking journey.');

  let admin: SupabaseClient | undefined;

  test.beforeAll(async () => {
    admin = createAdminClient();
    await resetClinic(admin, clinic);
  });

  test.afterAll(async () => {
    if (admin) await cleanupClinic(admin, clinic);
  });

  test('completes a guest request in English', async ({ page }) => {
    await gotoHydrated(page, '/');
    await chooseLanguage(page, 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.getByTestId('booking-start').click();
    await expect(page).toHaveURL(/\/book/);

    await chooseSlot(page, branchName, serviceName, englishDate);
    await page.getByTestId('booking-name').fill('English Guest');
    await page.getByTestId('booking-phone').fill('+639000000301');
    await sendRequest(page);

    await expect(page.getByTestId('booking-reference')).toBeVisible();
    await expect(page.getByTestId('booking-reference')).toContainText(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
    );
    await expect(page.getByTestId('booking-status')).toContainText(/pending/i);
  });

  test('switches to Tagalog without losing valid input', async ({ page }) => {
    await gotoHydrated(page, '/');
    await chooseLanguage(page, 'tl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'tl');

    await page.getByTestId('booking-start').click();
    await expect(page).toHaveURL(/\/book/);

    const selectedTime = await chooseSlot(page, branchName, serviceName, tagalogDate);
    await page.getByTestId('booking-name').fill('Tagalog Guest');
    await page.getByTestId('booking-phone').fill('+639000000302');

    await chooseLanguage(page, 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('booking-name')).toHaveValue('Tagalog Guest');
    await expect(page.getByTestId('booking-phone')).toHaveValue('+639000000302');
    await expect(page.locator('input[name="date"]')).toHaveValue(tagalogDate);
    await expect(page.locator('input[name="time"]')).toHaveValue(selectedTime);

    await chooseLanguage(page, 'tl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'tl');
    await expect(page.getByTestId('booking-name')).toHaveValue('Tagalog Guest');

    await sendRequest(page);
    await expect(page.getByTestId('booking-reference')).toBeVisible();
    await expect(page.getByTestId('booking-status')).toBeVisible();
  });

  test('asks for a message when the choice needs one', async ({ page }) => {
    await admin!.from('services').update({ requires_note: true }).eq('id', clinic.serviceId);
    try {
      await gotoHydrated(page, '/book');
      const note = page.getByTestId('booking-note');
      const fillContact = async () => {
        await page.getByTestId('booking-name').fill('Question Guest');
        await page.getByTestId('booking-phone').fill('+639000000303');
      };

      if (isPhone(page)) {
        // The question cannot be left until the message is written.
        const sheetNext = page.getByRole('dialog').getByRole('button', { name: 'Next' });
        await page.getByRole('radio', { name: new RegExp(branchName) }).dispatchEvent('click');
        await page.locator('[data-group="others"]').click();
        await page.getByRole('radio', { name: new RegExp(serviceName) }).dispatchEvent('click');
        await sheetNext.click();
        await nextStep(page);
        await expect(page.getByText('Still needed: your message.')).toBeVisible();

        await page.locator('[data-group="others"]').click();
        await note.fill('Do you do implants?');
        await sheetNext.click();
        await chooseTime(page, addDays(today, 9));
        await fillContact();
      } else {
        await chooseSlot(page, branchName, serviceName, addDays(today, 9));
        await fillContact();
        await page.getByTestId('booking-submit').click();
        await expect(page.getByText('Still needed: your message.')).toBeVisible();
        await note.fill('Do you do implants?');
      }

      await sendRequest(page);
      await expect(page.getByTestId('booking-reference')).toBeVisible();
    } finally {
      await admin!.from('services').update({ requires_note: false }).eq('id', clinic.serviceId);
    }
  });

  test('goes back one question on phones and keeps the answers', async ({ page }) => {
    test.skip(!isPhone(page), 'Wide screens show every question at once.');
    await gotoHydrated(page, '/book');
    await chooseSlot(page, branchName, serviceName, addDays(today, 10));

    await page.goBack();
    await expect(page.locator('input[name="timeChoice"]:checked')).toHaveCount(1);
    await expect(page.getByTestId('booking-next')).toBeVisible();
    await expect(page.getByTestId('booking-name')).toBeHidden();

    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.locator('[data-group="others"]')).toBeVisible();
    await expect(page.locator('input[name="date"]')).toHaveValue(addDays(today, 10));
  });

  test('renders Tagalog from the saved locale after reload', async ({ page }) => {
    const response = await page.request.get('/', {
      headers: { cookie: 'locale=tl' }
    });

    expect(await response.text()).toContain('I-book ang susunod');

    await gotoHydrated(page, '/');
    await chooseLanguage(page, 'tl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'tl');

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('lang', 'tl');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Magaang kamay');
  });
});
