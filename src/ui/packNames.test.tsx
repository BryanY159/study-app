import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LONG_TITLE, longNamePack } from '../../test/longNames';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { App } from './App';

const pack = longNamePack(3);

async function open(store = new MemoryDataStore(), hash = '#/packs') {
  window.location.hash = hash;
  render(
    <AppProvider store={store} meta={store} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}}>
      <App />
    </AppProvider>,
  );
  await screen.findByRole('main');
  return store;
}

const rename = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Actions for/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
  return screen.getByRole('dialog', { name: 'Rename pack' });
};
const switcher = () => within(screen.getByTestId('sidebar')).getAllByRole('button')[0];

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.location.hash = '';
});

describe('pack display names', () => {
  it('the pack title is the default, in full as the tooltip and accessible name', async () => {
    await open();
    expect(switcher().getAttribute('title')).toBe(LONG_TITLE);
    expect(switcher().getAttribute('aria-label')).toBe(LONG_TITLE);
    expect(screen.getByRole('heading', { level: 2, name: LONG_TITLE })).toBeTruthy();
  });

  it('a new name shows everywhere, is stored on the device only, and survives a restart', async () => {
    const store = await open();
    const dialog = rename();
    expect((within(dialog).getByRole('button', { name: 'Reset to original name' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText('Pack name'), { target: { value: '  Vell tides  ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Vell tides' })).toBeTruthy();
    expect(switcher().getAttribute('aria-label')).toBe('Vell tides');
    fireEvent.click(switcher());
    expect(screen.getByTestId('switcher').textContent).toContain('Vell tides');
    await waitFor(() => expect(store.meta.packNames).toEqual({ 'test-pack': 'Vell tides' }));
    // Not in any synced document.
    expect([...store.docs.values()].join('')).not.toContain('Vell tides');
    expect(pack.title).toBe(LONG_TITLE);

    cleanup();
    await open(store);
    expect(screen.getByRole('heading', { level: 2, name: 'Vell tides' })).toBeTruthy();
  });

  it('"Reset to original name" goes back to the title', async () => {
    const store = new MemoryDataStore();
    store.meta = { packNames: { 'test-pack': 'Vell tides' } };
    await open(store);
    fireEvent.click(within(rename()).getByRole('button', { name: 'Reset to original name' }));
    expect(screen.getByRole('heading', { level: 2, name: LONG_TITLE })).toBeTruthy();
    await waitFor(() => expect(store.meta.packNames).toEqual({}));
  });
});
