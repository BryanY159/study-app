import { expect, test } from '@playwright/test';
import { waitForSaved } from './flows';

test('choosing an app icon swaps the three links, loads them, and survives a reload', async ({ page, request }) => {
  await page.goto('/#/settings/icon');
  // With no pack the Welcome screen covers Home only; settings pages still open.
  await expect(page.getByTestId('icon-picker')).toBeVisible();
  await page.getByRole('radio', { name: 'Purple' }).click();
  // Nothing saved on this device, so the steps come straight away.
  await expect(page.getByTestId('readd-steps')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await waitForSaved(page, 'meta', 'appearance', "v?.icon === 'purple'");
  await page.reload();
  const href = (sel: string) => page.locator(sel).getAttribute('href');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', './manifest-purple.webmanifest');
  expect(await href('link[rel="apple-touch-icon"]')).toBe('./icons/purple/apple-touch-icon-180.png');
  const res = await request.get(new URL((await href('link[rel="manifest"]'))!, page.url()).href);
  for (const icon of (await res.json()).icons) expect((await request.get(new URL(icon.src, page.url()).href)).ok()).toBe(true);
});
