import { describe, expect, it } from 'vitest';
import v2 from '../../test/fixtures/sample-pack.v2.json';
import { makePack } from '../../test/makePack';
import { parsePack } from './checks';
import { DEFAULT_LEVELS, levelsOf, originsOf, type Pack } from './schema';

const pack = () => makePack({ alpha: 4 }, { questionCount: 2 });
const parse = (p: unknown): Pack => {
  const r = parsePack(p);
  if (!r.ok) throw new Error(r.errors.map((e) => `${e.path}: ${e.message}`).join('\n'));
  return r.pack;
};
const messages = (p: unknown) => {
  const r = parsePack(p);
  return r.ok ? '' : r.errors.map((e) => `${e.path}: ${e.message}`).join('\n');
};
const labels = (xs: readonly { label: string }[]) => xs.map((x) => x.label);

describe('a pack that declares nothing', () => {
  it('gets the default levels and no labelled origin', () => {
    const p = parse(pack());
    expect(levelsOf(p)).toEqual(DEFAULT_LEVELS);
    expect(labels(levelsOf(p))).toEqual(['Recall', 'Application', 'Analysis']);
    expect(originsOf(p)).toEqual([]);
  });

  it('accepts the level "analysis"', () => {
    const p = pack();
    p.questions[0].level = 'analysis';
    expect(messages(p)).toBe('');
  });

  it('rejects a level or origin it does not have', () => {
    const p = pack();
    p.questions[0].level = 'expert';
    p.questions[1].origin = 'elsewhere';
    expect(messages(p)).toMatch(/questions\.0\.level: unknown level "expert"/);
    expect(messages(p)).toMatch(/questions\.1\.origin: unknown origin "elsewhere"/);
  });
});

describe('declared levels and origins', () => {
  const declared = () => {
    const p = pack();
    p.levels = [{ id: 'sprout', label: 'Sprout' }, { id: 'bloom', label: 'Bloom' }];
    p.origins = [{ id: 'notebook', label: 'Field notebook', featured: true }];
    p.questions.forEach((q) => (q.level = 'sprout'));
    p.questions[0].origin = 'notebook';
    return p;
  };

  it('replace the defaults; "generated" stays valid', () => {
    const p = parse(declared());
    expect(labels(levelsOf(p))).toEqual(['Sprout', 'Bloom']);
    expect(labels(originsOf(p))).toEqual(['Field notebook']);
  });

  it('a default level is unknown once the pack declares its own', () => {
    const p = declared();
    p.questions[1].level = 'recall';
    expect(messages(p)).toMatch(/unknown level "recall"/);
  });

  it('a section may name a declared origin, not an undeclared one', () => {
    const p = declared();
    p.examBlueprint = { questionCount: 1, timeLimitMinutes: 5, minModuleShare: 0, sections: [{ name: 'Notes', origins: ['notebook'], count: 1 }] };
    expect(messages(p)).toBe('');
    p.examBlueprint.sections![0].origins = ['study-bank'];
    expect(messages(p)).toMatch(/sections\.0\.origins: unknown origin "study-bank"/);
  });

  it('ids are unique, and "all" is reserved', () => {
    const p = declared();
    p.levels!.push({ id: 'sprout', label: 'Again' });
    p.origins!.push({ id: 'all', label: 'Everything' });
    expect(messages(p)).toMatch(/levels\.2\.id: duplicate id "sprout"/);
    expect(messages(p)).toMatch(/origins\.1\.id: "all" is reserved/);
  });
});

describe('a pack from before v3.0', () => {
  it('keeps the labels it had', () => {
    const p = parse(v2);
    expect(labels(levelsOf(p))).toEqual(['Recall', 'Application', 'Clinical scenario']);
    expect(labels(originsOf(p))).toEqual(['Course practice', "Instructor's study bank"]);
    expect(originsOf(p)[1]).toMatchObject({ shortLabel: 'study bank', featured: true });
  });

  it('is recognized from a section origin alone', () => {
    const p = pack();
    p.examBlueprint = { questionCount: 1, timeLimitMinutes: 5, minModuleShare: 0, sections: [{ name: 'Bank', origins: ['study-bank'], count: 1 }] };
    expect(originsOf(parse(p)).map((o) => o.id)).toContain('study-bank');
  });

  it('is not rewritten: nothing is added to the parsed pack', () => {
    const p = parse(v2);
    expect(p.levels).toBeUndefined();
    expect(p.origins).toBeUndefined();
  });
});
