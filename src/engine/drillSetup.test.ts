import { describe, expect, it } from 'vitest';
import { attempt, makePack } from '../../test/makePack';
import type { Flag } from '../storage/docs';
import { chipPools, effectiveChip, effectiveCount, parseTyped, pickDrill, presetDisabled, type SetupInput } from './drillSetup';
import { indexPack } from './packIndex';
import { mulberry32 } from './rng';

const ix = indexPack(makePack({ a: 4, b: 4, c: 4, d: 4 }));
const all = new Set(ix.topic.keys());
const flag = (questionId: string): Flag => ({ questionId, packId: 'test-pack', itemType: 'question', reason: 'wrong-answer', note: '', at: '2026-11-01T00:00:00.000Z' }) as unknown as Flag;
const times = (ids: string[], correct: boolean) => ids.flatMap((id) => [attempt(id, correct)]);
// a: all wrong, b: 1 of 3 right, c: 2 of 3 right, d: all right. Every topic has 3 answers.
const q = (m: string, i: number) => `q-${m}-000${i}`;
const attempts = [
  ...times([q('a', 1), q('a', 2), q('a', 3)], false),
  ...times([q('b', 1)], true),
  ...times([q('b', 2), q('b', 3)], false),
  ...times([q('c', 1), q('c', 2)], true),
  ...times([q('c', 3)], false),
  ...times([q('d', 1), q('d', 2), q('d', 3)], true),
];
const counts = (over: Partial<SetupInput> = {}) => {
  const p = chipPools(ix, { topicIds: all, source: 'all', skipFlagged: false, attempts, flags: [flag(q('a', 1)), flag(q('d', 4))], ...over });
  return [p.all.length, p.unseen.length, p.missed.length, p.weak.length, p.flagged.length];
};

describe('drill setup counts (all, unseen, missed, weak, flagged)', () => {
  it('counts inside the chosen topics', () => {
    expect(counts()).toEqual([16, 4, 6, 12, 2]);
    expect(counts({ topicIds: new Set(['a-t']) })).toEqual([4, 1, 3, 4, 1]);
    expect(counts({ topicIds: new Set() })).toEqual([0, 0, 0, 0, 0]);
  });

  it('weak is the three weakest of the chosen topics, so narrowing re-ranks', () => {
    expect(counts()[3]).toBe(12); // a, b, c
    expect(counts({ topicIds: new Set(['d-t']) })[3]).toBe(4);
  });

  it('skip flagged removes them from every chip except Flagged', () => {
    expect(counts({ skipFlagged: true })).toEqual([14, 3, 5, 11, 2]);
  });

  it('keeps to one source when asked', () => {
    expect(counts({ source: 'nowhere' })).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('drill setup choices', () => {
  it('falls back to All when the chosen chip has nothing left', () => {
    const pools = chipPools(ix, { topicIds: new Set(['d-t']), source: 'all', skipFlagged: false, attempts, flags: [] });
    expect(effectiveChip('missed', pools)).toBe('all');
    expect(effectiveChip('unseen', pools)).toBe('unseen');
  });

  it('disables presets larger than the pool', () => {
    expect([10, 20, 40].map((n) => presetDisabled(n, 20))).toEqual([false, false, true]);
  });

  it('defaults to the last-used preset, else 20, else All', () => {
    expect(effectiveCount(10, 50)).toBe(10);
    expect(effectiveCount('all', 50)).toBe('all');
    expect(effectiveCount(40, 30)).toBe(20);
    expect(effectiveCount(null, 30)).toBe(20);
    expect(effectiveCount(null, 7)).toBe('all');
    expect(effectiveCount(10, 7)).toBe('all');
  });

  it('clamps a typed number to 1..pool and rejects anything else', () => {
    expect(['7', '0', '999', ' 12 '].map((t) => parseTyped(t, 30))).toEqual([7, 1, 30, 12]);
    expect(['', 'abc', '-3', '2.5'].map((t) => parseTyped(t, 30))).toEqual([null, null, null, null]);
    expect(parseTyped('5', 0)).toBeNull();
  });

  it('picks the asked number, keeping scenario sets whole', () => {
    const sets = indexPack(makePack({ a: 6 }, { groups: 2 }));
    expect(pickDrill(sets.pack.questions, 2, mulberry32(1))).toHaveLength(3);
    expect(pickDrill(ix.pack.questions, 7, mulberry32(1))).toHaveLength(7);
    expect(pickDrill(ix.pack.questions, 'all', mulberry32(1))).toHaveLength(16);
  });
});
