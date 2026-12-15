import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import fixture from '../../test/fixtures/sample-pack.json';
import { assembleMock } from '../engine/mock';
import { indexPack } from '../engine/packIndex';
import { overallStats, topicStats } from '../engine/progress';
import { mulberry32 } from '../engine/rng';
import { parsePack } from '../pack/checks';
import type { Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import type { Attempt } from '../storage/docs';
import { App } from './App';

const parsed = parsePack(structuredClone(fixture));
if (!parsed.ok) throw new Error('fixture');
const pack: Pack = parsed.pack;
const noCards: Pack = { ...pack, flashcards: undefined };

describe('flashcards never touch question scoring (FR-14)', () => {
  const attempts: Attempt[] = pack.questions.slice(0, 6).map((q, i) => ({ id: `a${i}`, questionId: q.id, packId: pack.packId, sessionId: 's', mode: 'drill', chosen: ['A'], correct: i % 2 === 0, at: `2026-11-1${i}T00:00:00Z`, ms: 1 }));
  it('topic and overall stats are identical with and without cards', () => {
    expect(topicStats(indexPack(pack), attempts)).toEqual(topicStats(indexPack(noCards), attempts));
    expect(overallStats(indexPack(pack), attempts)).toEqual(overallStats(indexPack(noCards), attempts));
  });
  it('mock assembly picks the same questions with and without cards', () => {
    expect(assembleMock(indexPack(pack), pack.examBlueprint, mulberry32(42))).toEqual(assembleMock(indexPack(noCards), noCards.examBlueprint, mulberry32(42)));
  });
});

function renderAt(hash: string, store = new MemoryDataStore(), p: Pack = pack) {
  window.location.hash = hash;
  render(
    <AppProvider store={store} bundledPacks={[p]} loadImported={async () => []} saveImported={async () => {}} now={() => new Date('2026-11-17T10:00:00')}>
      <App />
    </AppProvider>,
  );
  return store;
}

describe('drill: cards for a wrong answer', () => {
  afterEach(cleanup);

  /** Answer the question on screen right or wrong, using the pack's answer key. */
  function answer(correct: boolean) {
    const stem = screen.getByTestId('stem').textContent ?? '';
    const q = pack.questions.find((x) => stem.includes(x.stem))!;
    const key = q.options.find((o) => o.correct === correct)!.key;
    fireEvent.keyDown(window, { key: key.toLowerCase() });
    return q;
  }

  it('a wrong answer offers its related cards (or the topic cards); a right answer offers none', async () => {
    renderAt('#/drill?topics=alpha-glowroot-anatomy');
    fireEvent.click(await screen.findByRole('button', { name: /Start drill/ }));
    await screen.findByTestId('stem');
    answer(true);
    await screen.findByTestId('feedback');
    expect(screen.queryByTestId('related-cards')).toBeNull();
    fireEvent.keyDown(window, { key: 'Enter' });
    await waitFor(() => expect(screen.getByTestId('drill-position')).toHaveTextContent('Question 2 of'));
    const q = answer(false);
    await screen.findByTestId('feedback');
    const link = screen.getByTestId('related-cards');
    const related = pack.flashcards!.filter((c) => c.relatedQuestionIds.includes(q.id));
    if (related.length) {
      expect(link).toHaveTextContent(related.length === 1 ? 'Related card' : `${related.length} related cards`);
      expect(link.getAttribute('href')).toBe(`#/cards?ids=${related.map((c) => c.id).join(',')}`);
    } else {
      expect(link).toHaveTextContent('Topic cards');
    }
  });
});
