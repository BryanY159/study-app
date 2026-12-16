import { deckCounts, localDay } from '../engine/leitner';
import { flaggedCardIds } from '../engine/flags';
import { cardsOf, type Pack } from '../pack/schema';
import { newCardsRatedToday } from '../engine/leitner';
import { packReviews, schedulerStates } from '../storage/cards';
import type { CardsDoc, Flag, ProgressDoc } from '../storage/docs';

/** Cards to study today in a pack: those due, plus the new ones the daily limit still allows. Flagged ones follow "Skip flagged". */
export function dueCards(pack: Pack, cards: CardsDoc, progress: ProgressDoc, flags: readonly Flag[], now: Date): { due: number; newToday: number } {
  const skipped = progress.settings.hideFlagged ? flaggedCardIds(pack.packId, flags) : null;
  const deck = cardsOf(pack).filter((c) => !skipped?.has(c.id));
  if (!deck.length) return { due: 0, newToday: 0 };
  const today = localDay(now);
  const states = schedulerStates(cards, pack.packId, deck);
  const all = deckCounts(deck.map((c) => c.id), states, today);
  const newLeft = Math.max(0, progress.settings.newCardsPerDay - newCardsRatedToday(packReviews(cards, pack.packId), today));
  return { due: all.due, newToday: Math.min(all.new, newLeft) };
}

/** Two letters that stand for a pack: the first letters of its first two words, else its first two characters. */
export function packBadge(title: string): string {
  const words = title.split(/[^\p{L}\p{N}#+]+/u).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] ?? '?').slice(0, 2);
}
