import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fixture from '../../test/fixtures/sample-pack.json';
import { V23_SYNC_PATH } from '../../test/makeV23Sync';
import { parsePack } from '../pack/checks';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore, type DocName } from '../storage/DataStore';
import { App } from './App';

// A sync-file import reports success, and lets the user leave, only once every doc is written.

const parsed = parsePack(structuredClone(fixture));
if (!parsed.ok) throw new Error('fixture');
const pack = parsed.pack;
const syncFile = new File([readFileSync(V23_SYNC_PATH, 'utf8')], 'sync.json', { type: 'application/json' });

/** Holds back each write after `hold()` until `release()`; `fail` makes one doc's write fail. */
class SlowStore extends MemoryDataStore {
  private gate: Promise<void> = Promise.resolve();
  release = () => {};
  fail: DocName | null = null;
  hold() {
    this.gate = new Promise((resolve) => (this.release = resolve));
  }
  override async write(doc: DocName, data: unknown) {
    await this.gate;
    if (doc === this.fail) throw new Error('disk full');
    await super.write(doc, data);
  }
}

async function startImport(store: SlowStore) {
  window.location.hash = '#/data';
  render(
    <AppProvider store={store} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}}>
      <App />
    </AppProvider>,
  );
  fireEvent.change(await screen.findByTestId('sync-input'), { target: { files: [syncFile] } });
  await screen.findByTestId('sync-import');
  store.hold();
}

const goHome = async () => {
  await act(async () => {
    window.location.hash = '#/';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
};

beforeEach(() => {
  window.location.hash = '#/';
});
afterEach(cleanup);

describe.each([
  ['Merge', async () => fireEvent.click(screen.getByRole('button', { name: 'Merge' })), 'Merged the sync file'],
  [
    'Replace',
    async () => {
      fireEvent.click(screen.getByRole('radio', { name: /Replace/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Save a safety copy and continue' }));
      fireEvent.click(screen.getByRole('button', { name: 'Replace with this file' }));
    },
    'Replaced this device’s data',
  ],
])('%s', (_, confirm, success) => {
  it('reports success and allows leaving only after every write', async () => {
    const store = new SlowStore();
    await startImport(store);
    await confirm();

    expect(screen.getByTestId('sync-saving')).toBeInTheDocument();
    expect(screen.queryByTestId('data-message')).toBeNull();
    await goHome();
    expect(window.location.hash).toBe('#/data');
    expect(screen.getByTestId('sync-saving')).toBeInTheDocument();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);

    await act(async () => store.release());
    expect(await screen.findByTestId('data-message')).toHaveTextContent(success);
    expect(screen.queryByTestId('sync-saving')).toBeNull();
    for (const doc of ['progress', 'flags', 'cards'] as const) expect(store.docs.get(doc)).toContain('v23-');
    await goHome();
    expect(window.location.hash).toBe('#/');
  });

  it('a failed write is reported as an error, not as success', async () => {
    const store = new SlowStore();
    await startImport(store);
    store.fail = 'flags';
    await confirm();
    await act(async () => store.release());
    await waitFor(() => expect(screen.getByTestId('data-message')).toHaveTextContent('could not be saved'));
    expect(screen.queryByText(success, { exact: false })).toBeNull();
    expect(screen.queryByTestId('sync-saving')).toBeNull();
  });
});
