import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import { flagsToMarkdown } from '../engine/flags';
import { parsePack } from '../pack/checks';
import type { Flashcard, Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import type { Flag } from '../storage/docs';
import { App } from './App';
import { CardFace } from './components/CardFace';

const URL_SOURCE = { url: 'https://example.com/orrin/glowroots', title: 'Glowroot field guide' };

function urlPack(): Pack {
  const pack = makePack({ alpha: 2 }, { questionCount: 1 });
  pack.questions.forEach((q) => q.sources.push(URL_SOURCE));
  return pack;
}

beforeEach(() => {
  window.location.hash = '#/';
});
afterEach(cleanup);

describe('URL sources in a pack', () => {
  it('are accepted next to file sources', () => {
    const r = parsePack(urlPack());
    expect(r.ok && r.pack.questions[0].sources[1]).toEqual(URL_SOURCE);
  });

  it.each([
    [{ url: 'javascript:alert(1)', title: 'x' }],
    [{ url: 'file:///etc/hosts', title: 'x' }],
    [{ url: 'not a url', title: 'x' }],
    [{ url: 'https://example.com', title: ' ' }],
    [{ url: 'https://example.com' }],
  ])('rejects %j', (bad) => {
    const p = urlPack() as any;
    p.questions[0].sources = [bad];
    const r = parsePack(p);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors[0].path).toMatch(/^questions\.0\.sources\.0/);
  });

  it('show as a link that opens in a new tab, and Enter on it does not skip the question', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/drill';
    render(
      <AppProvider store={new MemoryDataStore()} bundledPacks={[urlPack()]} loadImported={async () => []} saveImported={async () => {}}>
        <App />
      </AppProvider>,
    );
    await user.click(await screen.findByRole('button', { name: /Start drill/ }));
    fireEvent.keyDown(window, { key: 'a' });
    const link = await screen.findByRole('link', { name: 'Glowroot field guide' });
    expect(link).toHaveAttribute('href', URL_SOURCE.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const before = screen.getByTestId('drill-position').textContent;
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(screen.getByTestId('drill-position').textContent).toBe(before);
  });

  it('show as a link on a flipped card', () => {
    const card: Flashcard = { id: 'c-a-0001', topicIds: ['alpha-t'], type: 'term', front: 'Front', back: 'Back', image: null, relatedQuestionIds: [], sources: [URL_SOURCE], status: 'verified' };
    render(<CardFace card={card} topicName="alpha topic" flipped />);
    expect(screen.getByRole('link', { name: 'Glowroot field guide' })).toHaveAttribute('href', URL_SOURCE.url);
  });

  it('are written out in the Markdown flag export', () => {
    const pack = urlPack();
    const flag: Flag = { id: 'f1', packId: pack.packId, packVersion: 1, itemType: 'question', questionId: pack.questions[0].id, reason: 'typo', comment: '', mode: 'drill', source: 'user', createdAt: '2026-11-20T10:00:00.000Z', updatedAt: '' };
    expect(flagsToMarkdown([flag], [pack])).toContain('Sources: source/sample/x.pdf (slide 1); Glowroot field guide (https://example.com/orrin/glowroots)');
  });
});
