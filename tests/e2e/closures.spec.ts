import { expect, test, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { gotoHydrated, waitForHydration } from '../helpers/browser.ts';
import {
  closureNames,
  cleanupClosureClinic,
  resetClosureClinic,
  type ClosureClinicFixture
} from '../helpers/closure-clinic.ts';
import { createAdminClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { createStaffUser, deleteUsersByPrefix } from '../helpers/staff.ts';

/**
 * Closure UI contract for T023-T025:
 * - `closures-branch`, `closures-date`, `closures-load`, `closures-save`,
 *   `closures-saved`, `closures-reopened`.
 * - `closures-affected-count`, `closures-affected-list`,
 *   `closure-recipient-<appointmentId>`.
 * - `closures-channel-sms`, `closures-channel-email`, `closures-preview`,
 *   `closures-preview-text`, `closures-send`.
 * - `delivery-results`, `delivery-result-<appointmentId>`,
 *   `delivery-retry-<appointmentId>`.
 * - `messenger-record-<appointmentId>`, `messenger-recorded-<appointmentId>`.
 * - `closures-reopen`, `closures-reopened`.
 */
const prefix = 't022e-';
const password = 'test-password-123';

test.describe('closure and delivery journey', () => {
  test.describe.configure({ timeout: 90_000 });
  test.skip(!hasSupabaseEnv, 'Local Supabase is required for closure journeys.');

  let admin!: SupabaseClient;
  let fixture!: ClosureClinicFixture;
  let ownerEmail = '';
  let staffEmail = '';

  test.beforeAll(async () => {
    admin = createAdminClient();
    fixture = await resetClosureClinic(admin);

    const owner = await createStaffUser(admin, {
      email: `${prefix}owner@example.test`,
      password,
      role: 'owner'
    });
    const staff = await createStaffUser(admin, {
      email: `${prefix}staff@example.test`,
      password,
      role: 'staff',
      branchIds: [fixture.clinicA.branchId]
    });

    ownerEmail = owner.email;
    staffEmail = staff.email;
  });

  test.afterAll(async () => {
    await cleanupClosureClinic(admin);
    await deleteUsersByPrefix(admin, prefix);
  });

  test('assigned staff close a date and review only its affected visits', async ({ page }) => {
    await signIn(page, staffEmail, password);
    await openClosures(page);

    await saveClosure(page, fixture.clinicA.branchId, fixture.dates.closure);

    await expect(page.getByTestId('closures-saved')).toBeVisible();
    await expect(page.getByTestId('closures-affected-count')).toContainText('5');

    for (const name of [
      closureNames.pending,
      closureNames.confirmed,
      closureNames.unknown,
      closureNames.unselected,
      closureNames.emailOnly
    ]) {
      await expect(
        page.getByTestId('closures-affected-list').getByText(name, { exact: true })
      ).toBeVisible();
    }

    for (const name of [
      closureNames.cancelled,
      closureNames.otherBranch,
      closureNames.otherDate,
      closureNames.past
    ]) {
      await expect(
        page.getByTestId('closures-affected-list').getByText(name, { exact: true })
      ).toHaveCount(0);
    }

    await expect(page.getByTestId('closures-reopen')).toHaveCount(0);
  });

  test('records manual Messenger follow-up for an affected visit', async ({ page }) => {
    await signIn(page, staffEmail, password);
    await openClosures(page);
    await saveClosure(page, fixture.clinicA.branchId, fixture.dates.other);

    await expect(page.getByTestId('closures-saved')).toBeVisible();
    await page.getByTestId(`messenger-record-${fixture.closureAppointments.otherDate.id}`).click();
    await expect(
      page.getByTestId(`messenger-recorded-${fixture.closureAppointments.otherDate.id}`)
    ).toBeVisible();

    const recorded = await admin
      .from('closure_impacts')
      .select('messenger_recorded_at')
      .eq('appointment_id', fixture.closureAppointments.otherDate.id)
      .single();

    expect(recorded.error).toBeNull();
    expect(typeof recorded.data?.messenger_recorded_at).toBe('string');
  });

  test('sends only selected recipients, shows every outcome, and retries one failure', async ({
    page
  }) => {
    await signIn(page, staffEmail, password);
    await openClosures(page);
    await saveClosure(page, fixture.clinicA.branchId, fixture.dates.send);

    for (const appointment of [
      fixture.sendAppointments.pending,
      fixture.sendAppointments.confirmed,
      fixture.sendAppointments.unknown,
      fixture.sendAppointments.emailOnly
    ]) {
      await page.getByTestId(`closure-recipient-${appointment.id}`).check();
    }

    await page.getByTestId(`closure-recipient-${fixture.sendAppointments.unselected.id}`).uncheck();

    await page.getByTestId('closures-channel-sms').check();
    await page.getByTestId('closures-preview').click();
    await expect(page.getByTestId('closures-preview-text')).toBeVisible();
    await page.getByTestId('closures-send').click();

    const results = page.getByTestId('delivery-results');
    await expect(results).toBeVisible();

    const pendingResult = page.getByTestId(
      `delivery-result-${fixture.sendAppointments.pending.id}`
    );
    await expect(pendingResult).toHaveAttribute('data-status', /accepted|delivered/);

    const failedResult = page.getByTestId(
      `delivery-result-${fixture.sendAppointments.confirmed.id}`
    );
    await expect(failedResult).toHaveAttribute('data-status', 'failed');
    await expect(
      page.getByTestId(`delivery-retry-${fixture.sendAppointments.confirmed.id}`)
    ).toBeVisible();

    const unknownResult = page.getByTestId(
      `delivery-result-${fixture.sendAppointments.unknown.id}`
    );
    await expect(unknownResult).toHaveAttribute('data-status', 'unknown');
    await expect(
      page.getByTestId(`delivery-retry-${fixture.sendAppointments.unknown.id}`)
    ).toHaveCount(0);

    const missingContactResult = page.getByTestId(
      `delivery-result-${fixture.sendAppointments.emailOnly.id}`
    );
    await expect(missingContactResult).toHaveAttribute('data-status', 'skipped');
    await expect(missingContactResult).toContainText(/missing|no .*contact/i);

    await expect(results).not.toContainText(closureNames.unselected);

    await page.getByTestId(`delivery-retry-${fixture.sendAppointments.confirmed.id}`).click();
    await expect(failedResult).toHaveAttribute('data-status', /accepted|delivered/);
    await expect(
      page.getByTestId(`delivery-retry-${fixture.sendAppointments.confirmed.id}`)
    ).toHaveCount(0);

    const unselectedNotices = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('impact_appointment_id', fixture.sendAppointments.unselected.id);

    expect(unselectedNotices.count).toBe(0);

    const retried = await admin
      .from('notifications')
      .select('status, attempt_count')
      .eq('impact_appointment_id', fixture.sendAppointments.confirmed.id)
      .single();

    expect(retried.error).toBeNull();
    expect(['accepted', 'delivered']).toContain(retried.data?.status);
    expect(retried.data?.attempt_count).toBe(2);

    const missingContact = await admin
      .from('notifications')
      .select('status, destination')
      .eq('impact_appointment_id', fixture.sendAppointments.emailOnly.id)
      .single();

    expect(missingContact.error).toBeNull();
    expect(missingContact.data).toEqual({ status: 'skipped', destination: null });
  });

  test('only the owner reopens a closed date', async ({ page }) => {
    await signIn(page, staffEmail, password);
    await openClosures(page);
    await saveClosure(page, fixture.clinicA.branchId, fixture.dates.reopen);

    await expect(page.getByTestId('closures-saved')).toBeVisible();
    await expect(page.getByTestId('closures-reopen')).toHaveCount(0);

    await page.getByTestId('staff-signout').click();
    await expect(page).toHaveURL(/\/staff\/login/);

    await signIn(page, ownerEmail, password);
    await openClosures(page);

    await page.getByTestId('closures-branch').selectOption(fixture.clinicA.branchId);
    await page.getByTestId('closures-date').fill(fixture.dates.reopen);
    await page.getByTestId('closures-date').blur();
    await page.getByTestId('closures-load').click();

    await expect(page.getByTestId('closures-reopen')).toBeVisible();
    await page.getByTestId('closures-reopen').click();

    await expect(page.getByTestId('closures-reopened')).toBeVisible();

    const remaining = await admin
      .from('closures')
      .select('id', { count: 'exact', head: true })
      .eq('branch_id', fixture.clinicA.branchId)
      .eq('local_date', fixture.dates.reopen);

    expect(remaining.count).toBe(0);
  });
});

async function openClosures(page: Page): Promise<void> {
  await gotoHydrated(page, '/staff/closures');
  await expect(page.getByTestId('closures-branch')).toBeVisible();
}

async function saveClosure(page: Page, branchId: string, date: string): Promise<void> {
  await page.getByTestId('closures-branch').selectOption(branchId);
  await page.getByTestId('closures-date').fill(date);
  await page.getByTestId('closures-date').blur();
  await page.getByTestId('closures-save').click();
}

async function signIn(page: Page, email: string, secret: string): Promise<void> {
  await gotoHydrated(page, '/staff/login');
  await expect(page).toHaveURL(/\/staff\/login/);
  await page.getByTestId('staff-login-email').fill(email);
  await page.getByTestId('staff-login-password').fill(secret);
  await page.getByTestId('staff-login-submit').click();
  await expect(page).not.toHaveURL(/\/staff\/login$/, { timeout: 10_000 });
  await waitForHydration(page);
}
