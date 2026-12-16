// "Compare" on a multiple-choice question: the order the answers are shown in and the ones crossed out.
// Pure, and about display only: scoring, stats and mastery never see it.

export interface Arrangement {
  /** Every option key, in display order. A crossed-out key keeps its place, so Restore puts it back. */
  order: string[];
  crossed: string[];
}

export const initialArrangement = (keys: readonly string[]): Arrangement => ({ order: [...keys], crossed: [] });

/** The saved arrangement if it still fits the question's options (a pack update can change them). */
export function arrangementFor(keys: readonly string[], saved: Arrangement | undefined): Arrangement {
  const fits = saved && saved.order.length === keys.length && keys.every((k) => saved.order.includes(k));
  return fits ? saved : initialArrangement(keys);
}

export const activeKeys = (a: Arrangement): string[] => a.order.filter((k) => !a.crossed.includes(k));
export const crossedKeys = (a: Arrangement): string[] => a.order.filter((k) => a.crossed.includes(k));

/** Swap an answer with the next one that is not crossed out: -1 earlier, 1 later. */
export function move(a: Arrangement, key: string, by: -1 | 1): Arrangement {
  const active = activeKeys(a);
  const i = active.indexOf(key);
  const other = active[i + by];
  if (i < 0 || other === undefined) return a;
  return { ...a, order: a.order.map((k) => (k === key ? other : k === other ? key : k)) };
}

export const crossOut = (a: Arrangement, key: string): Arrangement => (a.crossed.includes(key) ? a : { ...a, crossed: [...a.crossed, key] });
export const restore = (a: Arrangement, key: string): Arrangement => ({ ...a, crossed: a.crossed.filter((k) => k !== key) });
