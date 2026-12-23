import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { gotoHydrated, waitForHydration } from '../helpers/browser.ts';
import { createAdminClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import {
  cleanupStaffClinic,
  seedStaffClinic,
  type StaffClinicFixture
} from '../helpers/staff-clinic.ts';
import { createStaffUser, deleteUsersByPrefix } from '../helpers/staff.ts';
import { localSlot } from '../helpers/time.ts';

/**
 * Staff UI contract for T018-T021:
 * - `staff-login-email`, `staff-login-password`, `staff-login-submit`.
 * - `staff-new-password`, `staff-confirm-password`, `staff-password-submit`.
 * - `staff-signout`, `staff-calendar`, `calendar-date`, `calendar-refresh`.
 * - `team-email`, `team-temp-password`, `team-branches`, `team-create-submit`,
 *   `team-created-status`.
 */
const prefix = 't017e-';
const password = 'test-password-123';
const gatePassword = 'temp-password-123';
const newPassword = 'new-password-123';

test.describe('staff calendar journey', () => {
  test.describe.configure({ timeout: 20_000 });
  test.skip(!hasSupabaseEnv, 'Local Supabase is required for staff journeys.');

  let admin!: SupabaseClient;
  let fixture!: StaffClinicFixture;
  let ownerEmail = '';
  let staffAEmail = '';
  let gateEmail = '';

  test.beforeAll(async () => {
    admin = createAdminClient();
    fixture = await seedStaffClinic(admin);

    const owner = await createStaffUser(admin, {
      email: `${prefix}owner@example.test`,
      password,
      role: 'owner'
    });
    const staffA = await createStaffUser(admin, {
      email: `${prefix}staff-a@example.test`,
      password,
      role: 'staff',
      branchIds: [fixture.clinicA.branchId]
    });
    const gate = await createStaffUser(admin, {
      email: `${prefix}gate@example.test`,
      password: gatePassword,
      role: 'staff',
      gate: true,
      branchIds: [fixture.clinicA.branchId]
    });

    ownerEmail = owner.email;
    staffAEmail = staffA.email;
    gateEmail = gate.email;
  });

  test.afterAll(async () => {
    if (fixture) await cleanupStaffClinic(admin, fixture);
    if (admin) await deleteUsersByPrefix(admin, prefix);
  });

  async function signIn(page: Page, email: string, secret: string): Promise<void> {
    await gotoHydrated(page, '/staff/login');
    await expect(page).toHaveURL(/\/staff\/login/);
    await page.getByTestId('staff-login-email').fill(email);
    await page.getByTestId('staff-login-password').fill(secret);
    await page.getByTestId('staff-login-submit').click();
    await expect(page).not.toHaveURL(/\/staff\/login$/, { timeout: 10000 });
    await waitForHydration(page);
  }

  test('temporary password blocks the calendar until changed', async ({ page }) => {
    await signIn(page, gateEmail, gatePassword);
    await expect(page).toHaveURL(/\/staff\/password/);

    await page.goto('/staff/appointments');
    await expect(page).toHaveURL(/\/staff\/password/);

    await page.getByTestId('staff-new-password').fill(newPassword);
    await page.getByTestId('staff-confirm-password').fill(newPassword);
    await page.getByTestId('staff-password-submit').click();

    await expect(page).toHaveURL(/\/staff\/dashboard/);
    await expect(page.getByTestId('staff-dashboard')).toBeVisible();

    await page.getByTestId('staff-signout').click();
    await expect(page).toHaveURL(/\/staff\/login/);

    await signIn(page, gateEmail, newPassword);
    await expect(page).toHaveURL(/\/staff\/dashboard/);
  });

  test('owner creates a staff account that must set a password', async ({ page }) => {
    test.setTimeout(60_000);
    await signIn(page, ownerEmail, password);
    await gotoHydrated(page, '/staff/team');

    const createdEmail = `${prefix}created-${randomUUID()}@example.test`;
    const temporaryPassword = 'temp-password-456';

    await page.getByTestId('team-email').fill(createdEmail);
    await page.getByTestId('team-temp-password').fill(temporaryPassword);
    await page
      .getByTestId('team-branches')
      .locator(`input[value="${fixture.clinicA.branchId}"]`)
      .check();
    await page.getByTestId('team-create-submit').click();

    await expect(page.getByTestId('team-created-status')).toBeVisible({ timeout: 15_000 });

    await page.getByTestId('staff-signout').click();
    await expect(page).toHaveURL(/\/staff\/login/);

    await signIn(page, createdEmail, temporaryPassword);
    await expect(page).toHaveURL(/\/staff\/password/);
  });

  test('calendar receives live branch changes without a manual refresh', async ({ page }) => {
    test.setTimeout(45_000);

    await signIn(page, staffAEmail, password);
    await gotoHydrated(
      page,
      `/staff/appointments?branch=${fixture.clinicA.branchId}&date=${fixture.monday}`
    );
    await expect(page.getByTestId('staff-calendar')).toContainText(fixture.patientA);
    await expect(page.getByTestId('calendar-live')).toHaveAttribute('data-status', 'live', {
      timeout: 15_000
    });

    const livePatient = 'Live Patient A';
    const liveId = randomUUID();
    const inserted = await admin.from('appointments').insert({
      id: liveId,
      branch_id: fixture.clinicA.branchId,
      service_id: fixture.clinicA.serviceId,
      status: 'confirmed',
      starts_at: localSlot(fixture.monday, 15),
      ends_at: localSlot(fixture.monday, 15, 30),
      patient_name: livePatient,
      patient_phone: '+639000000405',
      patient_email: null,
      source: 'staff'
    });

    expect(inserted.error).toBeNull();
    await expect(page.getByTestId('staff-calendar')).toContainText(livePatient, {
      timeout: 15_000
    });

    const cancelled = await admin
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', liveId);

    expect(cancelled.error).toBeNull();
    await expect(page.getByRole('listitem').filter({ hasText: livePatient })).toContainText(
      'cancelled',
      { timeout: 15_000 }
    );

    const removed = await admin.from('appointments').delete().eq('id', liveId);

    expect(removed.error).toBeNull();
    await expect(page.getByTestId('staff-calendar')).not.toContainText(livePatient, {
      timeout: 15_000
    });
  });

  test('calendar is branch-scoped and recovers after reconnect', async ({ page, context }) => {
    await signIn(page, staffAEmail, password);
    await gotoHydrated(page, '/staff/appointments');

    await page.getByTestId('calendar-date').fill(fixture.monday);
    await page.getByTestId('calendar-refresh').click();
    await expect(page.getByTestId('staff-calendar')).toContainText(fixture.patientA);
    await expect(page.getByTestId('calendar-live')).toHaveAttribute('data-status', 'live', {
      timeout: 15_000
    });

    const wrongBranchStatus = await page.evaluate(async (url) => {
      const response = await fetch(url);
      return response.status;
    }, `/api/calendar?branch=${fixture.clinicB.branchId}&date=${fixture.tuesday}`);

    expect(wrongBranchStatus).toBe(403);

    const wrongRealtimeStatus = await page.evaluate(async (url) => {
      const response = await fetch(url);
      return response.status;
    }, `/api/calendar/realtime?branch=${fixture.clinicB.branchId}`);

    expect(wrongRealtimeStatus).toBe(403);

    const realtimeAccess = await page.evaluate(async (url) => {
      const response = await fetch(url);
      const body = await response.json();

      return {
        status: response.status,
        cacheControl: response.headers.get('cache-control'),
        topic: body.topic,
        hasToken: typeof body.accessToken === 'string' && body.accessToken.length > 0
      };
    }, `/api/calendar/realtime?branch=${fixture.clinicA.branchId}`);

    expect(realtimeAccess.status).toBe(200);
    expect(realtimeAccess.cacheControl).toContain('no-store');
    expect(realtimeAccess.topic).toBe(`branch:${fixture.clinicA.branchId}`);
    expect(realtimeAccess.hasToken).toBe(true);

    await context.setOffline(true);
    await expect(page.getByTestId('calendar-live')).toHaveAttribute('data-status', 'offline', {
      timeout: 5_000
    });

    const reconnectPatient = 'Reconnect Patient';
    const inserted = await admin.from('appointments').insert({
      id: randomUUID(),
      branch_id: fixture.clinicA.branchId,
      service_id: fixture.clinicA.serviceId,
      status: 'confirmed',
      starts_at: localSlot(fixture.monday, 11),
      ends_at: localSlot(fixture.monday, 11, 40),
      patient_name: reconnectPatient,
      patient_phone: '+639000000404',
      patient_email: null,
      source: 'staff'
    });

    expect(inserted.error).toBeNull();

    await context.setOffline(false);
    await expect(page.getByTestId('staff-calendar')).toContainText(reconnectPatient, {
      timeout: 20_000
    });
    await expect(page.getByTestId('calendar-live')).toHaveAttribute('data-status', 'live', {
      timeout: 15_000
    });
  });

  test('books an open time, moves it and cancels it', async ({ page }) => {
    test.setTimeout(60_000);
    await signIn(page, staffAEmail, password);
    await gotoHydrated(
      page,
      `/staff/appointments?branch=${fixture.clinicA.branchId}&date=${fixture.monday}`
    );

    const patient = `Panel Patient ${randomUUID().slice(0, 8)}`;
    const calendar = page.getByTestId('staff-calendar');
    await page.getByTestId('calendar-new').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: '1:00 PM' }).check();
    await dialog.getByRole('textbox', { name: /Patient name/ }).fill(patient);
    await dialog.getByRole('textbox', { name: 'Phone number' }).fill('+639000000406');
    await dialog.getByTestId('calendar-create-submit').click();

    await expect(dialog).toHaveCount(0);
    const row = calendar.getByRole('listitem').filter({ hasText: patient });
    await expect(row).toContainText('confirmed');
    await expect(row).toContainText('1:00 PM');

    await row.getByRole('button').click();
    const detail = page.getByRole('complementary', { name: 'Selected visit' });
    await detail.getByRole('button', { name: 'Move' }).click();
    await detail.getByRole('radio', { name: '3:00 PM' }).check();
    await detail.getByRole('button', { name: 'Move visit' }).click();
    await expect(row).toContainText('3:00 PM', { timeout: 10_000 });

    await row.getByRole('button').click();
    await detail.getByRole('button', { name: 'Cancel visit' }).click();
    await expect(row).toContainText('cancelled', { timeout: 10_000 });
  });

  test('the dashboard shows only assigned branches and answers a request', async ({ page }) => {
    test.setTimeout(45_000);

    const own = `Own Request ${randomUUID().slice(0, 8)}`;
    const other = `Other Request ${randomUUID().slice(0, 8)}`;
    const request = (branch: typeof fixture.clinicA, day: string, name: string) => ({
      id: randomUUID(),
      branch_id: branch.branchId,
      service_id: branch.serviceId,
      status: 'pending',
      starts_at: localSlot(day, 16),
      ends_at: localSlot(day, 16, 40),
      patient_name: name,
      patient_phone: '+639000000407',
      patient_email: null,
      source: 'guest'
    });
    const inserted = await admin
      .from('appointments')
      .insert([
        request(fixture.clinicA, fixture.monday, own),
        request(fixture.clinicB, fixture.tuesday, other)
      ]);
    expect(inserted.error).toBeNull();

    await signIn(page, staffAEmail, password);
    await expect(page).toHaveURL(/\/staff\/dashboard/);
    const dashboard = page.getByTestId('staff-dashboard');
    await expect(dashboard).toContainText(own);
    await expect(dashboard).not.toContainText(other);
    await expect(dashboard).not.toContainText('Staff Test Branch B');

    await page.getByRole('button', { name: `Confirm ${own}` }).click();
    await expect(page.getByRole('status')).toContainText('Appointment confirmed.');
    await expect(page.getByTestId('dashboard-request').filter({ hasText: own })).toHaveCount(0);

    // Its "New visit" link opens the booking panel on the calendar.
    await page.getByRole('link', { name: 'New visit' }).click();
    await expect(page.getByRole('dialog', { name: 'New visit' })).toBeVisible();
  });

  test('the owner turns online booking off for one service at one branch', async ({ page }) => {
    test.setTimeout(45_000);
    await signIn(page, ownerEmail, password);
    await gotoHydrated(page, '/staff/settings?tab=services');

    await page.getByRole('searchbox').fill('Staff Cleaning A');
    // By record id: other test data can share the same names.
    const online = page.locator(
      `form:has(input[value="${fixture.clinicA.serviceId}"]):has(input[value="${fixture.clinicA.branchId}"]) input[role="switch"]`
    );
    await expect(online).toBeChecked();
    await online.click();
    await expect(page.getByTestId('settings-saved')).toContainText('Branch service saved.');
    await expect(online).not.toBeChecked();
    await expect(page).toHaveURL(/tab=services/);

    const saved = await admin
      .from('branch_services')
      .select('online_booking_enabled')
      .eq('branch_id', fixture.clinicA.branchId)
      .eq('service_id', fixture.clinicA.serviceId)
      .single();
    expect(saved.data?.online_booking_enabled).toBe(false);

    // Put it back, and wait for the save so cleanup does not run under it.
    await online.click();
    await expect
      .poll(async () => {
        const row = await admin
          .from('audit_events')
          .select('id', { count: 'exact', head: true })
          .eq('branch_id', fixture.clinicA.branchId)
          .eq('operation', 'offering.saved');
        return row.count;
      })
      .toBeGreaterThanOrEqual(2);
    await expect(online).toBeChecked();
  });
});
