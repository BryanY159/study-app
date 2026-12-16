import { expect, test, type Page } from '@playwright/test';
import { importPack } from './flows';

// Compare in Drill and Mock at each viewport, on the Orrin fixture's invented questions.

const compare = (page: Page) => page.getByRole('button', { name: 'Compare' });
const sidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const radios = (page: Page) => page.getByRole('radiogroup', { name: 'Answer choices' }).getByRole('radio');

test('drill: cross out, move, submit, then feedback in A–D order', async ({ page }, info) => {
  const wide = info.project.use.viewport!.width >= 1024;
  const [earlier, later] = wide ? ['left', 'right'] : ['up', 'down'];
  await importPack(page, '/');
  await page.goto('/#/drill');
  await page.getByRole('button', { name: /Start drill/ }).click();
  await expect(radios(page).first()).toBeVisible();
  const count = await radios(page).count();
  await compare(page).click();
  const submit = page.getByRole('button', { name: /^Submit/ });
  await expect(submit).toBeDisabled();

  await radios(page).nth(1).click();
  await expect(submit).toHaveText('Submit B');
  await page.getByRole('button', { name: 'Cross out B' }).click();
  await expect(submit).toBeDisabled();
  await expect(page.getByTestId('crossed-row')).toContainText('Crossed out');
  await page.getByRole('button', { name: `Move A ${later}` }).click();
  await expect(radios(page).nth(1)).toContainText('A.');
  await expect(page.getByRole('button', { name: `Move C ${earlier}` })).toBeDisabled();

  for (const name of [`Move A ${earlier}`, 'Cross out A', 'Restore B']) {
    const box = (await page.getByRole('button', { name }).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  // Two columns on a laptop, one below it.
  const boxes = await page.getByTestId('compare-option').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(boxes).size).toBe(wide ? 2 : 1);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);

  await radios(page).first().click();
  await submit.click();
  await expect(page.getByTestId('feedback')).toBeVisible();
  await expect(page.getByTestId('feedback').locator('.option .key')).toHaveText(['A', 'B', 'C', 'D', 'E', 'F'].slice(0, count));
  await expect(compare(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(compare(page)).toHaveAttribute('aria-pressed', 'false');
});

test('mock: cross-outs are kept when coming back to a question', async ({ page }) => {
  await importPack(page, '/');
  await page.goto('/#/mock');
  await page.getByRole('button', { name: 'Start mock exam' }).click();
  await radios(page).first().click();
  await expect(radios(page).first()).toHaveAttribute('aria-checked', 'true');
  await compare(page).click();
  await page.getByRole('button', { name: 'Cross out B' }).click();
  await expect(page.getByRole('button', { name: /^Submit [A-F]/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(compare(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('crossed-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous question' }).click();
  await expect(page.getByTestId('crossed-row')).toHaveCount(1);
  await expect(compare(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(radios(page).first()).toHaveAttribute('aria-checked', 'true');

  // Still there after the app is reopened.
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByTestId('crossed-row')).toHaveCount(1);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});
