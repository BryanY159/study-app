// Today's goal and the streak, derived from what is already saved. Pure: the caller passes "now".
import type { CardsDoc, ProgressDoc, Session } from '../storage/docs';
import { addDays, localDay } from './leitner';

/** Finished sessions with at least one answered question, with the local day each one ended. */
function finished(progress: ProgressDoc): { session: Session; day: string }[] {
  const answered = new Set(progress.attempts.filter((a) => a.chosen.length).map((a) => a.sessionId));
  return progress.sessions.filter((s) => s.endedAt && answered.has(s.id)).map((session) => ({ session, day: localDay(new Date(session.endedAt!)) }));
}

/** Cram reviews don't count: they never change the schedule. */
const reviewDays = (cards: CardsDoc): string[] => cards.reviews.filter((r) => !r.cram).map((r) => localDay(new Date(r.at)));

export function dailyProgress(progress: ProgressDoc, cards: CardsDoc, now: Date): { cards: number; drills: number } {
  const today = localDay(now);
  return {
    cards: reviewDays(cards).filter((d) => d === today).length,
    drills: finished(progress).filter((f) => f.session.mode === 'drill' && f.day === today).length,
  };
}

/** Days in a row with a finished drill or mock, or a card review. Today not done yet doesn't break it. */
export function streak(progress: ProgressDoc, cards: CardsDoc, now: Date): number {
  const days = new Set([...finished(progress).map((f) => f.day), ...reviewDays(cards)]);
  const today = localDay(now);
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  for (; days.has(day); day = addDays(day, -1)) n++;
  return n;
}
