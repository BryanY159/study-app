import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { LONG_TITLE, longNamePack } from '../test/longNames';
import { importPack } from './flows';

// A long pack title, many modules and long topic names must not break the layout.

async function start(page: Page) {
  // A unique name: projects run in parallel and must not overwrite each other's file.
  const file = path.join(tmpdir(), `long-names-${test.info().project.name}-${test.info().repeatEachIndex}.json`);
  const pack = longNamePack();
  writeFileSync(file, JSON.stringify(pack));
  await importPack(page, '/', file, pack.questions.length);
  await page.goto('/#/');
  await expect(page.getByTestId('mastery')).toBeVisible();
}

const phone = () => test.info().project.name.includes('phone');

test('the pack name never pushes anything out of place', async ({ page }) => {
  await start(page);
  const name = page.getByRole('button', { name: LONG_TITLE, exact: true });
  await expect(name).toHaveAttribute('title', LONG_TITLE);
  const label = name.locator('.pack-name');
  const lines = await label.evaluate((e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || '20'));
  expect(Math.round(lines)).toBe(phone() ? 1 : 2);
  if (phone()) {
    const gear = (await page.locator('.app-header .gear').boundingBox())!;
    const box = (await name.boundingBox())!;
    expect(Math.abs(gear.y + gear.height / 2 - (box.y + box.height / 2))).toBeLessThan(8);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await name.click();
  const row = page.getByTestId('switcher').locator('.two-lines');
  expect(await row.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThan(50);
});

test('the mastery map scrolls inside the window; squares have tooltips; folding is remembered', async ({ page }) => {
  await start(page);
  const map = page.getByTestId('mastery');
  const list = map.locator('.mastery-list');
  expect((await map.boundingBox())!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(await list.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
  await expect(map.locator('.legend')).toBeVisible();

  const square = map.locator('.topic-square').first();
  const size = await square.evaluate((e) => parseFloat(getComputedStyle(e, '::before').width) || e.getBoundingClientRect().width);
  if (!phone()) expect(size).toBeGreaterThanOrEqual(28);
  if (!phone()) expect(size).toBeLessThanOrEqual(32);
  await square.focus();
  const tip = page.locator('.tooltip');
  await expect(tip).toContainText('island 1 read the evening tide');
  await expect(tip).toContainText('not yet');
  const t = (await tip.boundingBox())!;
  expect(t.x).toBeGreaterThanOrEqual(0);
  expect(t.x + t.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await square.blur();
  await expect(tip).toHaveCount(0);

  const first = map.getByRole('button', { name: /^Island 1:/ });
  await first.click();
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await page.reload();
  await expect(first).toHaveAttribute('aria-expanded', 'false');
});
