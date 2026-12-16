import { describe, expect, it } from 'vitest';
import { activeKeys, arrangementFor, crossedKeys, crossOut, initialArrangement, move, restore } from './compare';

const start = initialArrangement(['A', 'B', 'C', 'D']);

describe('compare arrangement', () => {
  it('crosses out and restores: the answer returns to its place', () => {
    const a = crossOut(start, 'B');
    expect(activeKeys(a)).toEqual(['A', 'C', 'D']);
    expect(crossedKeys(a)).toEqual(['B']);
    expect(crossOut(a, 'B')).toBe(a);
    expect(activeKeys(restore(a, 'B'))).toEqual(['A', 'B', 'C', 'D']);
  });

  it('moves among the answers that are not crossed out, and stops at the ends', () => {
    const a = crossOut(start, 'B');
    expect(activeKeys(move(a, 'C', -1))).toEqual(['C', 'A', 'D']);
    expect(activeKeys(move(a, 'A', 1))).toEqual(['C', 'A', 'D']);
    expect(move(a, 'A', -1)).toBe(a);
    expect(move(a, 'D', 1)).toBe(a);
    expect(move(a, 'B', 1)).toBe(a); // crossed out
    expect(crossedKeys(move(a, 'C', -1))).toEqual(['B']);
  });

  it('a saved arrangement that no longer fits the options is dropped', () => {
    const saved = crossOut(move(start, 'A', 1), 'C');
    expect(arrangementFor(['A', 'B', 'C', 'D'], saved)).toBe(saved);
    expect(arrangementFor(['A', 'B', 'C'], saved)).toEqual(initialArrangement(['A', 'B', 'C']));
    expect(arrangementFor(['A', 'B'], undefined)).toEqual(initialArrangement(['A', 'B']));
  });
});
