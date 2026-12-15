// How well a topic is known, for the mastery map and weak spots. Pure.
import type { TopicStat } from './progress';

export type Level = 'none' | 'weak' | 'ok' | 'strong';

export const WEAK_BELOW = 60;
export const STRONG_FROM = 80;
/** One miss shouldn't make a topic "weak": it needs this many answers first. */
export const WEAK_SPOT_MIN_ANSWERS = 3;
export const WEAK_SPOTS = 3;

export function level(s: { total: number; pct: number }): Level {
  if (!s.total) return 'none';
  return s.pct < WEAK_BELOW ? 'weak' : s.pct < STRONG_FROM ? 'ok' : 'strong';
}

/** The weakest topics with enough answers (`stats` is topicStats' order: weakest first). */
export const weakSpots = (stats: readonly TopicStat[]): TopicStat[] => stats.filter((t) => t.total >= WEAK_SPOT_MIN_ANSWERS).slice(0, WEAK_SPOTS);
