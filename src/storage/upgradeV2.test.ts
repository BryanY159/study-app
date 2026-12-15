// Data and packs written by v2.3.1 must keep working after the upgrade, with nothing for the user to do.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import pack from '../../test/fixtures/sample-pack.v2.json';
import { makeV23Sync, V23_SYNC_PATH } from '../../test/makeV23Sync';
import { parsePack } from '../pack/checks';
import { parseSyncFile } from './syncFile';

describe('a v2.3.1 pack', () => {
  it('still imports, with every question and card', () => {
    const r = parsePack(pack);
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    expect(r.pack.questions).toHaveLength(16);
    expect(r.pack.flashcards).toHaveLength(pack.flashcards.length);
  });
});

describe('a v2.3.1 sync file', () => {
  const text = readFileSync(V23_SYNC_PATH, 'utf8');

  it('the fixture is up to date with its generator', () => {
    expect(JSON.parse(text)).toEqual(makeV23Sync());
  });

  it('still imports, with progress, card boxes and flags', () => {
    const r = parseSyncFile(text);
    if (!r.ok) throw new Error(r.error);
    expect(r.file.progress.attempts).toHaveLength(3);
    expect(r.file.progress.sessions).toHaveLength(2);
    expect(r.file.cards.states['sample-orrin|c-alpha-0001'].box).toBe(3);
    expect(r.file.cards.states['sample-orrin|c-alpha-0002'].box).toBe(5);
    expect(r.file.flags.flags.map((f) => f.id)).toEqual(['v23-flag-question', 'v23-flag-card']);
  });
});
