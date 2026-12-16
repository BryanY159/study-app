import { expect, test } from '@playwright/test';
import { importPack } from './flows';

// "Skip flagged" on the Cards tab. The Orrin fixture has 10 cards, one of them pre-flagged.

test('Skip flagged takes flagged cards out of the counts and the session', async ({ page }) => {
  await importPack(page, '/');
  await page.goto('/#/cards');
  await expect(page.getByTestId('study-all')).toContainText('10 cards');

  const skip = page.getByRole('switch', { name: 'Skip flagged' });
  expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await skip.click();
  await expect(page.getByTestId('study-all')).toContainText('9 cards');
  await expect(page.getByTestId('start-cards')).toContainText('9 cards');

  // Flag the first card of a session: it is gone from the next one.
  await page.getByTestId('start-cards').click();
  await page.getByRole('button', { name: 'Flag this card' }).click();
  await page.getByRole('button', { name: 'Save flag' }).click();
  await page.getByRole('button', { name: 'End session' }).click();
  await page.goto('/#/cards');
  await expect(page.getByTestId('study-all')).toContainText('8 cards');

  // One setting for both: Drill shows the same switch on.
  await page.goto('/#/drill');
  await expect(page.getByRole('switch', { name: 'Skip flagged' })).toHaveAttribute('aria-checked', 'true');
});
