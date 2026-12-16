import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import fixture from '../../test/fixtures/sample-pack.json';
import { parsePack } from '../pack/checks';
import type { Pack } from '../pack/schema';
import { AppProvider, useApp } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { App } from './App';

// Compare in Drill and Mock. jsdom has no matchMedia, so this is the laptop layout (left / right).

const parsed = parsePack(structuredClone(fixture));
if (!parsed.ok) throw new Error('fixture');
const pack: Pack = parsed.pack;

async function open(hash: string, startName: RegExp) {
  window.location.hash = hash;
  let api: ReturnType<typeof useApp> | null = null;
  const Spy = () => {
    api = useApp();
    return null;
  };
  render(
    <AppProvider store={new MemoryDataStore()} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}}>
      <App />
      <Spy />
    </AppProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: startName }));
  await screen.findByTestId('stem');
  return { api: () => api! };
}

const compare = () => screen.getByRole('button', { name: 'Compare' });
const button = (name: string) => screen.getByRole('button', { name });
/** The answers' letters in screen order (the ones that are not crossed out). */
const letters = () => screen.getAllByRole('radio').map((r) => r.textContent!.trim()[0]);
const radio = (key: string) => screen.getAllByRole('radio')[letters().indexOf(key)];

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('Compare in a drill', () => {
  it('a tap only selects; cross out deselects and collapses; Submit answers; feedback is A–D again', async () => {
    const { api } = await open('#/drill', /^Start drill/);
    const all = letters();
    expect(compare()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(compare());
    expect(button('Submit')).toBeDisabled();

    fireEvent.click(radio('B'));
    expect(radio('B')).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByTestId('feedback')).toBeNull();
    expect(button('Submit B')).toBeEnabled();

    fireEvent.click(button('Cross out B'));
    expect(button('Submit')).toBeDisabled();
    expect(letters()).toEqual(all.filter((k) => k !== 'B'));
    expect(screen.getByTestId('crossed-row')).toHaveTextContent('BCrossed outRestore');
    expect(button('Restore B')).toHaveFocus();

    expect(button('Move A left')).toBeDisabled();
    fireEvent.click(button('Move A right'));
    expect(letters()[1]).toBe('A');
    fireEvent.keyDown(window, { key: 'b' }); // crossed out: the key does nothing
    expect(button('Submit')).toBeDisabled();
    fireEvent.keyDown(window, { key: 'a' }); // an answer key selects, it does not submit
    expect(screen.queryByTestId('feedback')).toBeNull();

    // Everything but one crossed out still needs a selection.
    for (const k of all.filter((x) => x !== 'B' && x !== 'C')) fireEvent.click(button(`Cross out ${k}`));
    expect(button('Submit')).toBeDisabled();
    fireEvent.click(radio('C'));
    fireEvent.click(button('Submit C'));

    const feedback = await screen.findByTestId('feedback');
    expect([...feedback.querySelectorAll('.option .key')].map((e) => e.textContent)).toEqual(all);
    expect(screen.queryByRole('button', { name: 'Compare' })).toBeNull();
    await waitFor(() => expect(api().progress.attempts.map((a) => a.chosen)).toEqual([['C']]));

    fireEvent.click(screen.getByRole('button', { name: /Next question/ }));
    await waitFor(() => expect(compare()).toHaveAttribute('aria-pressed', 'false'));
    expect(screen.queryByTestId('crossed-row')).toBeNull();
  });

  it('turning Compare off shows the normal view and keeps the arrangement for that question', async () => {
    await open('#/drill', /^Start drill/);
    const all = letters();
    fireEvent.click(compare());
    fireEvent.click(button('Cross out A'));
    fireEvent.click(compare());
    expect(letters()).toEqual(all);
    expect(screen.queryByTestId('crossed-row')).toBeNull();
    fireEvent.click(compare());
    expect(screen.getByTestId('crossed-row')).toBeInTheDocument();
  });
});

describe('Compare in a mock exam', () => {
  it('keeps each question’s cross-outs and order, with Compare off on return', async () => {
    const { api } = await open('#/mock', /^Start mock exam/);
    const mock = () => api().progress.activeMock!;
    const id = () => mock().questionIds[mock().current];
    const first = id();
    const all = letters();

    fireEvent.click(radio('A'));
    fireEvent.click(compare());
    expect(screen.queryByRole('button', { name: /^Submit [A-F]/ })).toBeNull();
    fireEvent.click(button('Cross out A'));
    await waitFor(() => expect(mock().answers[first]).toBeNull()); // crossing out the answer clears it
    fireEvent.click(button('Move B right'));
    const order = letters();
    expect(order[1]).toBe('B');

    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    await waitFor(() => expect(compare()).toHaveAttribute('aria-pressed', 'false'));
    expect(letters()).toHaveLength(all.length);
    expect(screen.queryByTestId('crossed-row')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Previous question' }));
    await waitFor(() => expect(screen.getByTestId('crossed-row')).toBeInTheDocument());
    expect(compare()).toHaveAttribute('aria-pressed', 'false');
    expect(letters()).toEqual(order);
    expect(screen.queryByRole('button', { name: /^Cross out/ })).toBeNull();

    fireEvent.click(radio('B')); // off: a tap still picks
    await waitFor(() => expect(mock().answers[first]).toBe('B'));
    fireEvent.keyDown(window, { key: 'a' }); // picking a crossed-out answer by key brings it back
    await waitFor(() => expect(mock().compare![first].crossed).toEqual([]));
    expect(mock().answers[first]).toBe('A');
  });
});
