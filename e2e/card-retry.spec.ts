import { expect, test } from '@playwright/test';
import { importPack } from './flows';

// A card missed again and again, on the Orrin fixture's 10 invented cards.

test('a repeatedly missed card returns twice, then the session ends without it', async ({ page }) => {
  await importPack(page, '/');
  await page.goto('/#/cards');
  await page.getByTestId('start-cards').click();
  await expect(page.getByTestId('card-position')).toHaveText(/Card 1 of 10/);
  // The text alone: the chips above it change from "New" to "Box 1".
  const front = page.getByTestId('card-front').locator('.card-front-text');
  const missed = await front.textContent();
  let ratings = 0;
  let shown = 0;
  while (!(await page.getByTestId('card-summary').isVisible()) && ratings < 20) {
    const miss = (await front.textContent()) === missed;
    await page.getByRole('button', { name: 'Show answer' }).click();
    // On a retry both buttons say where the card stays.
    if (miss && shown > 0) await expect(page.getByRole('button', { name: /^Got it/ })).toContainText('box 1 · tomorrow');
    await page.getByRole('button', { name: miss ? /^Again/ : /^Got it/ }).click();
    if (miss) shown++;
    ratings++;
    await expect(page.getByTestId('card-back')).toHaveCount(0);
  }
  expect(shown).toBe(3);
  expect(ratings).toBe(12);
  await expect(page.getByTestId('summary-reviewed')).toHaveText('10');
  await expect(page.getByTestId('summary-box1')).toHaveText('1');
});
