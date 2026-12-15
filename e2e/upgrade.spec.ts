import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { importPack, waitForSaved } from './flows';

// Upgrading from v2.3.1: the device already holds a v2-format pack and documents in IndexedDB
// (seeded here exactly as that version stored them). Nothing is asked of the user.

const PACK = path.resolve('test/fixtures/sample-pack.v2.json');
const SYNC = path.resolve('test/fixtures/sample-pack.v2-3-sync.json');
const pack = JSON.parse(readFileSync(PACK, 'utf8'));
const saved = JSON.parse(readFileSync(SYNC, 'utf8'));

async function seedDevice(page: Page) {
  // A page on the same origin that doesn't start the app.
  await page.goto('/spike/storage.html');
  await page.evaluate(
    async ([pack, saved]) => {
      const open = (name: string, stores: string[]) =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const q = indexedDB.open(name, 1);
          q.onupgradeneeded = () => stores.forEach((s) => q.result.createObjectStore(s));
          q.onsuccess = () => resolve(q.result);
          q.onerror = () => reject(q.error);
        });
      const put = (db: IDBDatabase, store: string, entries: [string, unknown][]) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(store, 'readwrite');
          entries.forEach(([key, value]) => tx.objectStore(store).put(value, key));
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      const data = await open('studyapp-data', ['docs', 'setAside', 'meta']);
      await put(data, 'docs', [['progress', saved.progress], ['flags', saved.flags], ['cards', saved.cards]]);
      await put(data, 'meta', [['legacyMigratedAt', '2026-11-20T10:00:00.000Z']]);
      data.close();
      const packs = await open('studyapp-packs', ['packs']);
      await put(packs, 'packs', [['imported', [pack]]]);
      packs.close();
    },
    [pack, saved],
  );
}

async function expectUpgraded(page: Page) {
  await page.goto('/#/progress');
  const rows = page.locator('section', { has: page.getByRole('heading', { name: 'Session history' }) }).locator('.list-row');
  await expect(rows).toHaveCount(2);

  await page.goto('/#/drill');
  await expect(page.getByTestId('bank-tile')).toContainText("Instructor's study bank");
  await expect(page.getByTestId('bank-progress')).toContainText('1 / 2 worked through');

  await page.goto('/#/flags');
  const flags = page.getByTestId('flag-item');
  await expect(flags.filter({ hasText: 'Ask about the second option.' })).toContainText('Follow up later');
  await expect(flags.filter({ hasText: 'c-alpha-0001' })).toContainText('Follow up later');
  await expect(page.getByText(/office hours/i)).toHaveCount(0);

  // Card boxes are where they were.
  await waitForSaved(page, 'docs', 'cards', "v.states['sample-orrin|c-alpha-0001'].box === 3 && v.states['sample-orrin|c-alpha-0002'].box === 5");
}

test('a device with v2.3.1 data keeps its pack, progress, card boxes and flags', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await seedDevice(page);
  await page.goto('/');
  await expectUpgraded(page);

  // The next save writes the flags doc in the new form.
  await page.goto('/#/flags');
  const flag = page.getByTestId('flag-item').filter({ hasText: 'Ask about the second option.' });
  await flag.getByRole('button', { name: 'Edit note' }).click();
  await page.getByRole('textbox').fill('Ask about the second option, again.');
  await page.getByRole('button', { name: 'Save flag' }).click();
  await waitForSaved(page, 'docs', 'flags', "v.schemaVersion === 3 && v.flags.every((f) => f.reason === 'follow-up')");
  expect(errors).toEqual([]);
});

test('a v2-format pack and a v2.3.1 sync file import', async ({ page }) => {
  await importPack(page, '/', PACK);
  await page.goto('/#/data');
  await page.getByTestId('sync-input').setInputFiles(SYNC);
  // Reload the instant success is reported, with no wait at all: everything must already be saved.
  await page.evaluate(() => {
    new MutationObserver((_, observer) => {
      if (!document.querySelector('[data-testid=data-message]')?.textContent?.includes('Merged')) return;
      observer.disconnect();
      location.reload();
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const reloaded = page.waitForEvent('load');
  await page.getByTestId('sync-import').getByRole('button', { name: 'Merge' }).click();
  await reloaded;
  await expectUpgraded(page);
});
