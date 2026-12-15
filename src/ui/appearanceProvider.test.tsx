import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import type { Pack } from '../pack/schema';
import { AppProvider, useApp } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { MIRROR_KEY } from './appearance';

const noImports = async () => [] as Pack[];
const noSave = async () => {};

function Probe() {
  const { appearance, setAppearance } = useApp();
  return (
    <div>
      <span data-testid="accent">{appearance.accent}</span>
      <button onClick={() => (setAppearance({ accent: 'orange' }), setAppearance({ corners: 'sharp', shadows: true }))}>change</button>
    </div>
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('appearance in the app', () => {
  it('applies a saved appearance from the device-local meta store, never from the synced documents', async () => {
    const store = new MemoryDataStore();
    store.meta = { appearance: { theme: 'dark', accent: 'teal' } };
    render(
      <AppProvider store={store} meta={store} bundledPacks={[makePack({ a: 1 })]} loadImported={noImports} saveImported={noSave}>
        <Probe />
      </AppProvider>,
    );
    await screen.findByTestId('accent');
    expect(screen.getByTestId('accent').textContent).toBe('teal');
    // Set by an effect, which can run after the text is already on screen.
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('dark'));
    expect(document.documentElement.getAttribute('data-accent')).toBe('teal');
  });

  it('two changes in a row both land, are saved to meta, and are mirrored for the next first paint', async () => {
    const store = new MemoryDataStore();
    render(
      <AppProvider store={store} meta={store} bundledPacks={[makePack({ a: 1 })]} loadImported={noImports} saveImported={noSave}>
        <Probe />
      </AppProvider>,
    );
    await screen.findByTestId('accent');
    act(() => screen.getByText('change').click());
    await waitFor(() => expect(store.meta.appearance).toMatchObject({ accent: 'orange', corners: 'sharp', shadows: true }));
    expect(document.documentElement.getAttribute('data-corners')).toBe('sharp');
    expect(document.documentElement.getAttribute('data-shadows')).toBe('on');
    expect(JSON.parse(window.localStorage.getItem(MIRROR_KEY)!)).toMatchObject({ accent: 'orange', corners: 'sharp' });
    // Nothing about looks is in the synced documents.
    expect(JSON.stringify(await store.read('progress'))).not.toContain('orange');
  });
});
