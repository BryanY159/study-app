import { createStore, del, get, set, type UseStore } from 'idb-keyval';
import { parsePack } from '../pack/checks';
import type { Pack } from '../pack/schema';

// Imported packs live in IndexedDB (they can be large). One entry per packId.

let db: UseStore | undefined;
const store = () => (db ??= createStore('studyapp-packs', 'packs'));
const KEY = 'imported';

const loadRaw = async (): Promise<unknown[]> => ((await get(KEY, store())) as unknown[] | undefined) ?? [];

export async function loadImportedPacks(): Promise<Pack[]> {
  // Re-validate on load; a pack that no longer parses is left out quietly. The code-block rules are
  // for import only: a pack that was accepted before they existed stays usable.
  return (await loadRaw()).flatMap((p) => {
    const r = parsePack(p, { code: false });
    return r.ok ? [r.pack] : [];
  });
}

export async function saveImportedPack(pack: Pack): Promise<void> {
  // Other packs are kept exactly as stored, including any that did not load.
  const others = (await loadRaw()).filter((p) => (p as { packId?: unknown } | null)?.packId !== pack.packId);
  await set(KEY, [...others, pack], store());
}

export async function removeImportedPack(packId: string): Promise<void> {
  await set(KEY, (await loadRaw()).filter((p) => (p as { packId?: unknown } | null)?.packId !== packId), store());
}

export async function clearImportedPacks(): Promise<void> {
  await del(KEY, store());
}

/** Bundled + imported: the highest version of each packId wins. */
export function choosePacks(bundled: Pack[], imported: Pack[]): Pack[] {
  const best = new Map<string, Pack>();
  for (const p of [...bundled, ...imported]) {
    const cur = best.get(p.packId);
    if (!cur || p.version > cur.version) best.set(p.packId, p);
  }
  return [...best.values()];
}
