import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import type { Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { emptyProgress, ProgressDocSchema, type ProgressDoc } from '../storage/docs';
import { App } from './App';
import { ago } from './screens/Settings';

const noImports = async () => [] as Pack[];
const noSave = async () => {};

async function open(store = new MemoryDataStore()) {
  window.location.hash = '#/settings';
  render(
    <AppProvider store={store} meta={store} bundledPacks={[makePack({ a: 2 })]} loadImported={noImports} saveImported={noSave}>
      <App />
    </AppProvider>,
  );
  await screen.findByTestId('settings');
  return store;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('settings', () => {
  it('study settings are saved with progress (per device)', async () => {
    const store = await open();
    fireEvent.click(screen.getByRole('button', { name: 'More: Cards per day goal' }));
    fireEvent.click(screen.getByRole('button', { name: 'More: Drills per day goal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fewer: New cards per day' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Show timer in mock exams' }));
    await waitFor(async () =>
      expect(((await store.read('progress')) as ProgressDoc).settings).toMatchObject({ dailyCardGoal: 25, dailyDrillGoal: 2, newCardsPerDay: 15, showMockTimer: false }),
    );
  });

  it('appearance choices are applied at once and kept on the device only', async () => {
    const store = await open();
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Pink' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Rounded' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Shadows' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Top bar' }));
    await waitFor(() => expect(store.meta.appearance).toMatchObject({ theme: 'dark', accent: 'pink', corners: 'rounded', shadows: true, laptopNav: 'top' }));
    expect(document.documentElement.getAttribute('data-accent')).toBe('pink');
    expect(screen.getByRole('radio', { name: 'Pink' }).getAttribute('aria-checked')).toBe('true');
  });

  it('settings saved before v3.1 load with the defaults', () => {
    const old = { ...emptyProgress(), settings: { hideFlagged: true, activePackId: null, newCardsPerDay: 7 } };
    expect(ProgressDocSchema.parse(old).settings).toEqual({ hideFlagged: true, activePackId: null, newCardsPerDay: 7, dailyCardGoal: 20, dailyDrillGoal: 1, showMockTimer: true });
  });

  it('says how long ago the last backup was', () => {
    const now = new Date(2026, 11, 15, 12);
    expect(ago(undefined, now)).toBe('Never');
    expect(ago(new Date(2026, 11, 15, 1).toISOString(), now)).toBe('Today');
    expect(ago(new Date(2026, 11, 14, 23).toISOString(), now)).toBe('Yesterday');
    expect(ago(new Date(2026, 11, 12, 9).toISOString(), now)).toBe('3 days ago');
  });
});
