import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attempt, makePack } from '../../test/makePack';
import type { Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import type { ShareEnv } from '../storage/backup';
import { MemoryDataStore } from '../storage/DataStore';
import { emptyProgress, type ProgressDoc } from '../storage/docs';
import { App } from './App';

const pack = makePack({ a: 2 });
const shared: File[] = [];
/** A phone's Share sheet that the person completes, or dismisses. */
const shareEnv = (dismiss = false): ShareEnv => ({
  touch: true,
  canShare: () => true,
  share: async ({ files }) => {
    if (dismiss) throw Object.assign(new Error('dismissed'), { name: 'AbortError' });
    shared.push(...files!);
  },
});

async function open(store: MemoryDataStore, hash: string, packs: Pack[] = [pack], env = shareEnv()) {
  window.location.hash = hash;
  render(
    <AppProvider store={store} meta={store} shareEnv={env} bundledPacks={packs} loadImported={async () => []} saveImported={async () => {}}>
      <App />
    </AppProvider>,
  );
  await screen.findByRole('main');
  return store;
}

async function withAnswers(): Promise<MemoryDataStore> {
  const store = new MemoryDataStore();
  store.meta = { deviceLabel: 'Phone' };
  await store.write('progress', { ...emptyProgress(), settings: { ...emptyProgress().settings, dailyCardGoal: 35 }, attempts: [{ ...attempt('q-a-0001', true), id: 'x1' }] });
  return store;
}

const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

afterEach(() => {
  cleanup();
  shared.length = 0;
  window.localStorage.clear();
  window.location.hash = '';
});

describe('changing the app icon', () => {
  it('saves a sync file before switching, then shows the re-add steps; restoring on the fresh app brings it all back', async () => {
    const store = await open(await withAnswers(), '#/settings/icon');
    pick('Teal');
    const sheet = screen.getByRole('dialog', { name: 'Teal icon' });
    expect(within(sheet).queryByTestId('readd-steps')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Original' }).getAttribute('aria-checked')).toBe('true');

    fireEvent.click(within(sheet).getByRole('button', { name: 'Save backup' }));
    expect((await within(sheet).findByTestId('readd-steps')).textContent).toContain('import your pack, then “Import sync file”');
    expect(shared).toHaveLength(1);
    expect(within(sheet).getByTestId('backup-name').textContent).toContain(shared[0].name);
    await waitFor(() => expect(store.meta.appearance).toMatchObject({ icon: 'teal' }));

    // Removed and added again: nothing saved, no pack.
    cleanup();
    const fresh = await open(new MemoryDataStore(), '#/', []);
    fireEvent.change(screen.getByTestId('welcome-sync-input'), { target: { files: [new File([await shared[0].text()], shared[0].name)] } });
    expect((await screen.findByTestId('welcome-restored')).textContent).toBe('Sync file restored');
    const progress = (await fresh.read('progress')) as ProgressDoc;
    expect(progress.attempts.map((a) => a.id)).toEqual(['x1']);
    expect(progress.settings.dailyCardGoal).toBe(35);
  });

  it('a dismissed Share sheet, or Cancel, leaves the icon as it was', async () => {
    const store = await open(await withAnswers(), '#/settings/icon', [pack], shareEnv(true));
    pick('Teal');
    fireEvent.click(screen.getByRole('button', { name: 'Save backup' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('readd-steps')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store.meta.appearance).toBeUndefined();
  });

  it('on an installed iPhone app the steps remove it, choose the icon again in Safari, then restore', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148');
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    try {
      await open(new MemoryDataStore(), '#/settings/icon', []);
      pick('Teal');
      expect([...screen.getByTestId('readd-steps').children].map((li) => li.textContent)).toEqual([
        'Have your pack file and backup at hand',
        'Remove Study from the Home Screen',
        'In Safari, open Study and choose the Teal icon',
        'Share, then Add to Home Screen',
        'Open it, import your pack, then “Import sync file”',
      ]);
    } finally {
      delete (navigator as { standalone?: boolean }).standalone;
      vi.restoreAllMocks();
    }
  });

  it('with nothing saved there is nothing to back up', async () => {
    const store = await open(new MemoryDataStore(), '#/settings/icon', []);
    pick('Teal');
    expect(screen.getByTestId('readd-steps')).toBeTruthy();
    await waitFor(() => expect(store.meta.appearance).toMatchObject({ icon: 'teal' }));
  });
});
