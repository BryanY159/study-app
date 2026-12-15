import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { App } from './App';

// Brief §1: labels, data and actions only. These are the openings of the explanations v3.0 showed.
const HELPER = /tap to |click to |press enter|keys?:|you'll be asked|you can |no feedback until|questions you reported|installing puts|nothing else to do/i;

const pack = makePack({ a: 3 });
const routes = ['#/', '#/drill', '#/mock', '#/cards', '#/progress', '#/packs', '#/settings', '#/flags', '#/data'];

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('no helper text', () => {
  it.each(routes)('%s', async (hash) => {
    window.location.hash = hash;
    render(
      <AppProvider store={new MemoryDataStore()} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}}>
        <App />
      </AppProvider>,
    );
    await screen.findByRole('main');
    expect(document.body.textContent).not.toMatch(HELPER);
  });
});
