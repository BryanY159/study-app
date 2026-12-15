// "Reset progress" for one pack. The documents are merged by union (across saves and sync files), so a
// plain delete would come back. Each reset is remembered with its time, and anything older is dropped
// again after every merge.
import type { CardsDoc, ProgressDoc } from './docs';

export type PackResets = Record<string, string>;

/** Both sides' resets; the later time wins for a pack reset on two devices. */
export function mergeResets(a: PackResets | undefined, b: PackResets | undefined): PackResets | undefined {
  if (!a) return b;
  if (!b) return a;
  const out = { ...a };
  for (const [id, at] of Object.entries(b)) if (!out[id] || at > out[id]) out[id] = at;
  return out;
}

export function applyResetsToProgress(d: ProgressDoc): ProgressDoc {
  const resets = d.packResets;
  if (!resets) return d;
  const kept = (packId: string, at: string) => !resets[packId] || at > resets[packId];
  return {
    ...d,
    attempts: d.attempts.filter((a) => kept(a.packId, a.at)),
    sessions: d.sessions.filter((s) => kept(s.packId, s.startedAt)),
    activeMock: d.activeMock && kept(d.activeMock.packId, d.activeMock.startedAt) ? d.activeMock : null,
  };
}

export function applyResetsToCards(d: CardsDoc): CardsDoc {
  const resets = d.packResets;
  if (!resets) return d;
  // A card key is "packId|cardId".
  const kept = (key: string, at: string) => {
    const reset = resets[key.slice(0, key.indexOf('|'))];
    return !reset || at > reset;
  };
  return {
    ...d,
    states: Object.fromEntries(Object.entries(d.states).filter(([k, s]) => kept(k, s.updatedAt))),
    reviews: d.reviews.filter((r) => kept(r.cardKey, r.at)),
  };
}
