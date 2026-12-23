import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { chooseSlot, sendRequest } from '../helpers/booking.ts';
import { gotoHydrated } from '../helpers/browser.ts';
import { cleanupClinic, resetClinic, type TestClinic } from '../helpers/clinic.ts';
import { createAdminClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { addDays, todayInManila } from '../helpers/time.ts';

const clinic: TestClinic = {
  branchId: 'f2000000-0000-4000-8000-000000000001',
  serviceId: 'f2000000-0000-4000-8000-000000000002'
};

const branchName = 'Test Branch';
const serviceName = 'Test Cleaning';
const bookingDate = addDays(todayInManila(), 12);

test.describe('public bundle boundary', () => {
  test.describe.configure({ timeout: 30_000 });
  test.skip(!hasSupabaseEnv, 'Local Supabase is required for the public bundle check.');

  let admin: SupabaseClient;

  test.beforeAll(async () => {
    admin = createAdminClient();
    await resetClinic(admin, clinic);
  });

  test.afterAll(async () => {
    await cleanupClinic(admin, clinic);
  });

  test('completes public booking without requesting staff calendar assets', async ({ page }) => {
    const requestedPaths: string[] = [];

    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin === 'http://localhost:4317') requestedPaths.push(url.pathname);
    });

    await gotoHydrated(page, '/');
    await page.getByTestId('booking-start').click();
    await expect(page).toHaveURL(/\/book/);

    await chooseSlot(page, branchName, serviceName, bookingDate);
    await page.getByTestId('booking-name').fill('Bundle Guest');
    await page.getByTestId('booking-phone').fill('+639000000888');
    await sendRequest(page);

    await expect(page.getByTestId('booking-reference')).toBeVisible();
    await expect(page.getByTestId('booking-status')).toContainText(/pending/i);

    expect(requestedPaths.some((path) => path.startsWith('/_app/immutable/'))).toBe(true);
    expect(requestedPaths.some((path) => path.startsWith('/staff'))).toBe(false);
    expect(requestedPaths.some((path) => path.startsWith('/api/calendar'))).toBe(false);
    expect(requestedPaths.some((path) => path.includes('calendar-realtime'))).toBe(false);

    const manifest = JSON.parse(
      readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
    ) as Record<string, { file?: string; src?: string }>;

    // Staff calendar modules are present only as lazy route chunks, never as
    // eager imports of the public entry.
    const publicEntry = Object.values(manifest).find((entry) =>
      entry.src?.endsWith('generated/build/client-optimized/app.js')
    );
    expect(publicEntry?.file).toContain('_app/immutable/entry/app');
  });
});
