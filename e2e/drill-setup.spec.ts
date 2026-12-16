import { expect, test, type Page } from '@playwright/test';
import { importPack } from './flows';

// The drill setup screen (Orrin sample pack: "Second season" holds 3 confirmed and 1 unconfirmed
// question). Runs at phone, tablet and desktop, on both Chromium and WebKit.

const start = (page: Page) => page.getByRole('button', { name: /^Start drill/ });

async function fits(page: Page, inside: string) {
  const bad = await page.evaluate((selector) => {
    const small = [...document.querySelectorAll<HTMLElement>(`${selector} button, ${selector} .pick, ${selector} .other-count, ${selector} .switch`)]
      .filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height < 40)
      .map((el) => el.textContent?.trim().slice(0, 30));
    return { over: document.documentElement.scrollWidth - window.innerWidth, small };
  }, inside);
  expect(bad.over, 'horizontal overflow in px').toBeLessThanOrEqual(0);
  expect(bad.small, 'small targets').toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await importPack(page, '/');
  await page.goto('/#/drill');
});

test('change topics in the sheet, type a number, and drill that many', async ({ page }) => {
  await expect(page.getByTestId('topics-row')).toContainText('All topics');
  const which = page.getByRole('radiogroup', { name: 'Which ones' });
  await expect(which.getByRole('radio', { name: 'All 16' })).toBeChecked();
  await fits(page, 'main');
  const presets = (await page.getByRole('radiogroup', { name: 'How many' }).boundingBox())!;
  const field = (await page.getByRole('textbox', { name: 'Other number of questions' }).boundingBox())!;
  expect(Math.abs(presets.y + presets.height / 2 - (field.y + field.height / 2)), 'Other sits on the preset row').toBeLessThan(2);

  await page.getByTestId('topics-row').click();
  const sheet = page.getByRole('dialog', { name: 'Topics' });
  await fits(page, '.topics-sheet');
  await sheet.getByRole('checkbox', { name: 'Second season' }).uncheck();
  await expect(sheet.getByRole('button', { name: 'Done · 12 questions' })).toBeInViewport();
  await sheet.getByRole('button', { name: 'Done · 12 questions' }).click();
  await expect(sheet).toHaveCount(0);

  await expect(page.getByTestId('topics-row')).toContainText('12 questions');
  await expect(which.getByRole('radio', { name: 'All 12' })).toBeChecked();
  await expect(start(page)).toBeInViewport();

  const other = page.getByRole('textbox', { name: 'Other number of questions' });
  await other.fill('99');
  await other.blur();
  await expect(other).toHaveValue('12');
  await other.fill('5');
  await expect(page.getByRole('radio', { name: '10', exact: true })).not.toBeChecked();
  // Linked scenario questions are never split, so the button says what the drill will really hold.
  await expect(start(page)).toHaveText(/Start drill · \d+ questions/);
  const total = Number((await start(page).textContent())!.match(/\d+/)![0]);
  expect(total).toBeGreaterThanOrEqual(5);
  await start(page).click();
  await expect(page.getByTestId('drill-position')).toContainText(`Question 1 of ${total}`);
});

test('Escape closes the sheet and the choices survive a reload', async ({ page }) => {
  await page.getByTestId('topics-row').click();
  await page.getByRole('checkbox', { name: 'Second season' }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('radio', { name: '10', exact: true }).check();
  await page.reload();
  await expect(page.getByTestId('topics-row')).toContainText('12 questions');
  await expect(page.getByRole('radio', { name: '10', exact: true })).toBeChecked();
});
