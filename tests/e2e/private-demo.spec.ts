import { expect, test, type Page } from '@playwright/test';

const demoBaseURL = process.env.DEMO_BASE_URL ?? '';
const allowedEmail = process.env.DEMO_ALLOWED_EMAIL ?? '';
const allowedPassword = process.env.DEMO_ALLOWED_PASSWORD ?? '';
const deniedEmail = process.env.DEMO_DENIED_EMAIL ?? '';
const deniedPassword = process.env.DEMO_DENIED_PASSWORD ?? '';

const hasDemoCredentials = Boolean(
  demoBaseURL && allowedEmail && allowedPassword && deniedEmail && deniedPassword
);

test.describe('private demo gate', () => {
  test.describe.configure({ timeout: 45_000 });
  test.skip(
    !hasDemoCredentials,
    'Set DEMO_BASE_URL and authorized/denied demo credentials to run the private deployment check.'
  );
  test.use({ baseURL: demoBaseURL });

  test('denies signed-out visitors before any clinic data', async ({ page, request }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/staff\/login/);

    const availability = await request.get('/api/availability');
    expect([401, 403]).toContain(availability.status());
  });

  test('denies a signed-in account that is not on the demo allowlist', async ({ page }) => {
    await signIn(page, deniedEmail, deniedPassword);

    const response = await page.goto('/staff/appointments');
    expect(response?.status()).toBe(403);
    await expect(page.locator('body')).toContainText(/access denied|forbidden/i);
  });

  test('allows an authorized tester and keeps live delivery blocked', async ({ page }) => {
    await signIn(page, allowedEmail, allowedPassword);
    await page.goto('/staff/appointments');
    await expect(page.getByTestId('staff-calendar')).toBeVisible();

    const receipt = await page.request.post('/api/delivery/receipt', {
      data: { providerRef: 'demo-check', status: 'delivered' }
    });

    expect(receipt.status()).not.toBe(200);
    expect([401, 404, 409, 503]).toContain(receipt.status());
  });
});

async function signIn(page: Page, email: string, secret: string): Promise<void> {
  await page.goto('/staff/login');
  await page.getByTestId('staff-login-email').fill(email);
  await page.getByTestId('staff-login-password').fill(secret);
  await page.getByTestId('staff-login-submit').click();
}
