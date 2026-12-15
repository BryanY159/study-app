import { cardsOf } from '../../pack/schema';
import { useApp } from '../../state/AppProvider';

/** Roughly how long a session takes: about 20 seconds a card. */
export const minutesFor = (cards: number): number => Math.max(1, Math.round((cards * 20) / 60));

/**
 * FR-14: after a wrong drill answer, offer the cards for it: the cards that list this
 * question as related, or else the topic's cards. Opens deck setup on just those (a cram).
 */
export function RelatedCardsLink({ questionId, topicIds }: { questionId: string; topicIds: readonly string[] }) {
  const { ix } = useApp();
  if (!ix) return null;
  const deck = cardsOf(ix.pack);
  const related = deck.filter((c) => c.relatedQuestionIds.includes(questionId));
  const topical = related.length ? [] : deck.filter((c) => c.topicIds.some((t) => topicIds.includes(t)));
  const ids = (related.length ? related : topical).map((c) => c.id);
  if (!ids.length) return null;
  const label = related.length ? `Review the ${related.length} related card${related.length === 1 ? '' : 's'}` : 'Review cards for this topic';
  return (
    <a className="btn small related-cards" href={`#/cards?ids=${ids.join(',')}`} data-testid="related-cards">
      {label} →
    </a>
  );
}
