import { expect, type Page } from '@playwright/test';

/** Below this width the booking page asks one question per screen. */
export const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 1280) < 900;

export async function nextStep(page: Page): Promise<void> {
  if (isPhone(page)) await page.getByTestId('booking-next').click();
}

export async function chooseSlot(
  page: Page,
  branchName: string,
  serviceName: string,
  localDate: string
): Promise<string> {
  await page.getByRole('radio', { name: new RegExp(branchName) }).dispatchEvent('click');
  await page.locator('[data-group="others"]').click();
  await page.getByRole('radio', { name: new RegExp(serviceName) }).dispatchEvent('click');

  return chooseTime(page, localDate);
}

/** The day and time, from the point where the treatment is chosen. */
export async function chooseTime(page: Page, localDate: string): Promise<string> {
  await page.locator(`input[name="dateChoice"][value="${localDate}"]`).dispatchEvent('click');

  const time = page.locator('input[name="timeChoice"]').nth(1);
  await time.dispatchEvent('click');
  const value = await time.inputValue();

  // On phones, move on to the contact details.
  await nextStep(page);
  await expect(page.getByTestId('booking-name')).toBeVisible();

  return value;
}

export async function sendRequest(page: Page): Promise<void> {
  await nextStep(page);
  await page.getByTestId('booking-submit').click();
}
