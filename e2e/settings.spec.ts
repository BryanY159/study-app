import { expect, test } from '@playwright/test';
import { importPack, waitForSaved } from './flows';

// Settings at every viewport: each choice is kept across a reload.

test('appearance and study settings persist across a reload', async ({ page }) => {
  await importPack(page, '/');
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.getByRole('radio', { name: 'Purple' }).click();
  await page.getByRole('radio', { name: 'Sharp' }).click();
  await page.getByRole('switch', { name: 'Shadows' }).click();
  await page.getByRole('button', { name: 'More: Cards per day goal' }).click();
  await page.getByRole('switch', { name: 'Show timer in mock exams' }).click();
  await waitForSaved(page, 'meta', 'appearance', "v?.accent === 'purple' && v?.shadows === true && v?.corners === 'sharp' && v?.theme === 'dark'");
  await waitForSaved(page, 'docs', 'progress', 'v?.settings?.dailyCardGoal === 25 && v?.settings?.showMockTimer === false');

  await page.reload();
  await expect(page.getByTestId('settings')).toBeVisible();
  for (const name of ['Dark', 'Purple', 'Sharp']) await expect(page.getByRole('radio', { name })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Shadows' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Show timer in mock exams' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('group', { name: 'Cards per day goal' })).toContainText('25');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-accent'))).toBe('purple');
});

test('the header stays one row with a long pack name', async ({ page }) => {
  test.skip(!test.info().project.name.includes('phone'), 'only the phone header holds the pack switcher by default');
  await importPack(page, '/');
  await page.goto('/#/');
  const gear = (await page.locator('.app-header .gear').boundingBox())!;
  const name = (await page.locator('.app-header .pack-switch').boundingBox())!;
  expect(Math.abs(gear.y + gear.height / 2 - (name.y + name.height / 2))).toBeLessThan(8);
});
