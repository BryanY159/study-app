import { describe, expect, it } from 'vitest';
import { WEAKEST_SHOWN, weakestTopics } from '../engine/progress';

describe('weakestTopics (FR-17)', () => {
  const t = (id: string, total: number) => ({ id, total });
  // Input is already weakest-first (topicStats' order); untried topics are last.
  const stats = [t('w1', 4), t('w2', 4), t('w3', 2), t('w4', 1), t('w5', 1), t('w6', 3), t('w7', 5), t('never', 0)];

  it('shows the 5 weakest attempted topics, in order', () => {
    expect(weakestTopics(stats, false).map((x) => x.id)).toEqual(['w1', 'w2', 'w3', 'w4', 'w5']);
    expect(WEAKEST_SHOWN).toBe(5);
  });

  it('"Show all" lists every attempted topic and never the untried ones', () => {
    expect(weakestTopics(stats, true).map((x) => x.id)).toEqual(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7']);
  });

  it('fewer than 5 attempted: shows those; none: empty', () => {
    expect(weakestTopics([t('a', 1), t('b', 0)], false).map((x) => x.id)).toEqual(['a']);
    expect(weakestTopics([t('b', 0)], false)).toEqual([]);
  });
});
