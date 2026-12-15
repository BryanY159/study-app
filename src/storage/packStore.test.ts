import 'fake-indexeddb/auto';
import { createStore, get, set } from 'idb-keyval';
import { describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import { loadImportedPacks, removeImportedPack, saveImportedPack } from './packStore';

const store = createStore('studyapp-packs', 'packs');

describe('stored packs', () => {
  it('a pack with a broken code fence still loads, and importing another keeps every stored pack', async () => {
    const old = makePack({ alpha: 1 }, { questionCount: 1 });
    old.questions[0].stem = '```\nnever closed';
    const unreadable = { packId: 'perf-pack', version: 1 };
    await set('imported', [old, unreadable], store);
    expect((await loadImportedPacks()).map((p) => p.packId)).toEqual(['test-pack']);

    await saveImportedPack({ ...makePack({ beta: 1 }, { questionCount: 1 }), packId: 'sample-orrin' });
    expect((await loadImportedPacks()).map((p) => p.packId)).toEqual(['test-pack', 'sample-orrin']);
    expect(((await get('imported', store)) as { packId: string }[]).map((p) => p.packId)).toEqual(['test-pack', 'perf-pack', 'sample-orrin']);

    // Removing one pack leaves the others as stored, the unreadable one too.
    await removeImportedPack('test-pack');
    expect(((await get('imported', store)) as { packId: string }[]).map((p) => p.packId)).toEqual(['perf-pack', 'sample-orrin']);
  });
});
