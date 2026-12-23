import { expect, test, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { gotoHydrated, waitForHydration } from '../helpers/browser.ts';
import {
  cleanupStaffClinic,
  seedStaffClinic,
  type StaffClinicFixture
} from '../helpers/staff-clinic.ts';
import { createAdminClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { createStaffUser, deleteUsersByPrefix } from '../helpers/staff.ts';

const prefix = 't027e-';
const password = 'test-password-123';

test.describe('offline schedule journey', () => {
  test.describe.configure({ timeout: 90_000 });
  test.skip(!hasSupabaseEnv, 'Local Supabase is required for offline journeys.');

  let admin!: SupabaseClient;
  let fixture!: StaffClinicFixture;
  let staffEmail = '';

  test.beforeAll(async () => {
    admin = createAdminClient();
    fixture = await seedStaffClinic(admin);

    const staff = await createStaffUser(admin, {
      email: `${prefix}staff@example.test`,
      password,
      role: 'staff',
      branchIds: [fixture.clinicA.branchId]
    });

    staffEmail = staff.email;
  });

  test.afterAll(async () => {
    await cleanupStaffClinic(admin, fixture);
    await deleteUsersByPrefix(admin, prefix);
  });

  test('saves a de-identified schedule, reopens offline, and rejects writes', async ({
    page,
    context
  }) => {
    await signIn(page, staffEmail, password);
    await gotoHydrated(
      page,
      `/staff/appointments?branch=${fixture.clinicA.branchId}&date=${fixture.monday}`
    );
    await expect(page.getByTestId('staff-calendar')).toContainText(fixture.patientA);

    await expect
      .poll(async () => (await readStoredSnapshot(page))?.from ?? null)
      .toBe(fixture.monday);

    const stored = await readStoredSnapshot(page);
    expect(stored).not.toBeNull();
    expect(stored?.branch.id).toBe(fixture.clinicA.branchId);
    expect(stored?.from).toBe(fixture.monday);
    expect(stored?.days[0].appointments).toHaveLength(1);
    expect(stored?.days[0].appointments[0].status).toBe('confirmed');

    const serialized = JSON.stringify(stored);
    expect(serialized).not.toContain(fixture.patientA);
    expect(serialized).not.toContain('+639000000401');
    expect(serialized).not.toContain('patient_name');

    const wrongBranchStatus = await page.evaluate(async (url) => {
      return (await fetch(url)).status;
    }, `/api/schedule-snapshot?branch=${fixture.clinicB.branchId}&from=${fixture.monday}&to=${fixture.monday}`);

    expect(wrongBranchStatus).toBe(403);

    await ensureControlled(page);
    await gotoHydrated(page, '/offline');
    await expect(page.getByTestId('offline-schedule')).toBeVisible();
    await expect(page.getByTestId('offline-saved-at')).toBeVisible();
    await expect(page.getByTestId('offline-appointment')).toHaveCount(1);

    await page.reload();
    await waitForHydration(page);

    await context.setOffline(true);
    await page.goto('/offline');

    await expect(page.getByTestId('offline-schedule')).toBeVisible();
    await expect(page.getByTestId('offline-date')).toContainText(
      new Intl.DateTimeFormat('en-US', {
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC'
      }).format(new Date(`${fixture.monday}T00:00:00Z`))
    );
    await expect(page.getByTestId('offline-appointment')).toHaveCount(1);
    await expect(page.locator('body')).not.toContainText(fixture.patientA);

    const offlineWrite = await page.evaluate(async () => {
      try {
        await fetch('/book', { method: 'POST', body: new FormData() });
        return 'saved';
      } catch {
        return 'blocked';
      }
    });

    expect(offlineWrite).toBe('blocked');

    await context.setOffline(false);
    await page.goto('/offline');
    await expect(page.getByTestId('offline-schedule')).toBeVisible();
  });

  test('clears the saved schedule on sign-out', async ({ page }) => {
    await signIn(page, staffEmail, password);
    await gotoHydrated(
      page,
      `/staff/appointments?branch=${fixture.clinicA.branchId}&date=${fixture.monday}`
    );
    await expect.poll(async () => Boolean(await readStoredSnapshot(page))).toBe(true);

    await page.getByTestId('staff-signout').click();
    await expect(page).toHaveURL(/\/staff\/login/);

    await expect.poll(async () => (await readStoredSnapshot(page)) === null).toBe(true);
  });
});

async function signIn(page: Page, email: string, secret: string): Promise<void> {
  await gotoHydrated(page, '/staff/login');
  await page.getByTestId('staff-login-email').fill(email);
  await page.getByTestId('staff-login-password').fill(secret);
  await page.getByTestId('staff-login-submit').click();
  await expect(page).not.toHaveURL(/\/staff\/login$/, { timeout: 10_000 });
  await waitForHydration(page);
}

async function ensureControlled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload();
    await page.waitForLoadState('load');
  }

  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
      timeout: 15_000
    })
    .toBe(true);
}

async function readStoredSnapshot(page: Page): Promise<StoredSnapshot | null> {
  return page.evaluate(async (): Promise<StoredSnapshot | null> => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('leidi-buds-offline', 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('schedule')) {
          request.result.createObjectStore('schedule');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction('schedule', 'readonly');
        const request = transaction.objectStore('schedule').get('current');
        request.onsuccess = () => resolve((request.result as StoredSnapshot | undefined) ?? null);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  });
}

interface StoredSnapshot {
  branch: { id: string; name: string; timeZone: string };
  from: string;
  to: string;
  days: Array<{
    date: string;
    appointments: Array<{ id: string; startsAt: string; endsAt: string; status: string }>;
  }>;
}
