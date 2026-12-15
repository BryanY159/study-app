// Data and packs written by v2.3.1 must keep working after the upgrade, with nothing for the user to do.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import pack from '../../test/fixtures/sample-pack.v2.json';
import { makeV23Sync, V23_SYNC_PATH } from '../../test/makeV23Sync';
import { parsePack } from '../pack/checks';
import { emptyFlags, FlagsDocSchema, type FlagsDoc } from './docs';
import { docCodec } from './sync';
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

describe('the "office-hours" reason becomes "follow-up"', () => {
  const sync = makeV23Sync() as { flags: { schemaVersion: number; flags: Record<string, unknown>[] } };

  it('in a saved flags doc, which is then written as version 3', () => {
    const doc = FlagsDocSchema.parse(sync.flags);
    expect(doc.schemaVersion).toBe(3);
    expect(doc.flags.map((f) => f.reason)).toEqual(['follow-up', 'follow-up']);
  });

  it('in a sync file', () => {
    const r = parseSyncFile(JSON.stringify(sync));
    expect(r.ok && r.file.flags.flags[0].reason).toBe('follow-up');
  });

  it('in a v1.4 backup and in pre-v1.5 localStorage data (both read through the same flags schema)', () => {
    const flags = { ...sync.flags, schemaVersion: 1 };
    const empty = makeV23Sync() as { progress: unknown };
    const backup = parseSyncFile(JSON.stringify({ kind: 'studyapp-backup', createdAt: 't', progress: empty.progress, flags }));
    expect(backup.ok && backup.file.flags.flags[0].reason).toBe('follow-up');
    const legacy = docCodec.parse('flags', flags);
    expect(legacy.ok && (legacy.value as FlagsDoc).flags[0].reason).toBe('follow-up');
  });

  it('in a pack pre-flag', () => {
    const p = structuredClone(pack) as any;
    Object.assign(p.questions[0], { status: 'unconfirmed', preflag: { reason: 'office-hours', note: 'Two answers look right.' } });
    const r = parsePack(p);
    expect(r.ok && r.pack.questions[0].preflag?.reason).toBe('follow-up');
  });

  it('an app from before v3.0 sees the new doc as newer, so it leaves it alone', () => {
    // v2.3.1 read flags up to version 2 and treated anything higher as newer.
    expect(emptyFlags().schemaVersion).toBeGreaterThan(2);
  });
});
