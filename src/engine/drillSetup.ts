// The numbers and choices on the drill setup screen. Pure, so every rule is unit-tested.
import type { Attempt, Flag } from '../storage/docs';
import { WEAK_SPOTS, weakSpots } from './mastery';
import type { PackIndex } from './packIndex';
import { toUnits } from './packIndex';
import { topicStats } from './progress';
import { shuffle, type Rand } from './rng';
import { drillPool, type DrillSource } from './select';
import type { Question } from '../pack/schema';

export const CHIPS = ['all', 'unseen', 'missed', 'weak', 'flagged'] as const;
export type Chip = (typeof CHIPS)[number];
export const CHIP_LABELS: Record<Chip, string> = { all: 'All', unseen: 'Not seen', missed: 'Missed', weak: 'Weak', flagged: 'Flagged' };

export const PRESETS = [10, 20, 40] as const;
export const DEFAULT_PRESET = 20;
/** A preset, a number typed into "Other", or the whole pool. */
export type Count = number | 'all';

export interface SetupInput {
  topicIds: ReadonlySet<string>;
  source: DrillSource;
  skipFlagged: boolean;
  attempts: readonly Attempt[];
  flags: readonly Flag[];
}

/** Ids of this pack's flagged questions. */
export const flaggedIds = (ix: PackIndex, flags: readonly Flag[]): Set<string> =>
  new Set(flags.filter((f) => f.packId === ix.pack.packId && f.itemType === 'question' && ix.question.has(f.questionId)).map((f) => f.questionId));

/**
 * The questions behind each chip, all inside the chosen topics and source. "Skip flagged" applies to
 * every chip but Flagged. "Weak" is the weakest topics among the chosen ones that have enough answers.
 */
export function chipPools(ix: PackIndex, input: SetupInput): Record<Chip, Question[]> {
  const attempts = input.attempts.filter((a) => a.packId === ix.pack.packId);
  const flagged = flaggedIds(ix, input.flags);
  const excludeIds = input.skipFlagged ? flagged : new Set<string>();
  const base = { topicIds: input.topicIds, source: input.source, count: 'all' as const, excludeIds };
  const weak = new Set(weakSpots(topicStats(ix, attempts).filter((t) => input.topicIds.has(t.topicId))).slice(0, WEAK_SPOTS).map((t) => t.topicId));
  return {
    all: drillPool(ix, attempts, { ...base, filter: 'all' }),
    unseen: drillPool(ix, attempts, { ...base, filter: 'unseen' }),
    missed: drillPool(ix, attempts, { ...base, filter: 'missed' }),
    weak: drillPool(ix, attempts, { ...base, filter: 'all' }).filter((q) => q.topicIds.some((t) => weak.has(t))),
    flagged: drillPool(ix, attempts, { ...base, filter: 'all', excludeIds: undefined }).filter((q) => flagged.has(q.id)),
  };
}

/** A chip with nothing in it can't stay chosen. */
export const effectiveChip = (chip: Chip, pools: Record<Chip, readonly unknown[]>): Chip => (pools[chip].length ? chip : 'all');

export const presetDisabled = (preset: number, pool: number): boolean => preset > pool;

/** The preset in force for a pool of this size: the last one used while it fits, else 20, else all. */
export function effectiveCount(saved: Count | null, pool: number): Count {
  if (saved === 'all' || (saved !== null && saved <= pool)) return saved;
  return DEFAULT_PRESET <= pool ? DEFAULT_PRESET : 'all';
}

/** What was typed into "Other", kept within 1..pool. Empty or not a whole number: null (go back). */
export function parseTyped(text: string, pool: number): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t) || pool < 1) return null;
  return Math.min(Math.max(Number(t), 1), pool);
}

/** `count` questions in random order. Scenario sets are never split, so it can be a little over. */
export function pickDrill(pool: readonly Question[], count: Count, rand: Rand): Question[] {
  const limit = count === 'all' ? Infinity : count;
  const out: Question[] = [];
  for (const unit of shuffle(toUnits([...pool]), rand)) {
    if (out.length >= limit) break;
    out.push(...unit);
  }
  return out;
}
