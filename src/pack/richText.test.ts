import { describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import { checkPack, parsePack } from './checks';
import { parseRich, plainPreview } from './richText';
import type { Flashcard, Pack } from './schema';

const FENCE = '```';
const block = (code: string, lang = '') => `${FENCE}${lang}\n${code}\n${FENCE}`;

describe('parseRich', () => {
  it('leaves plain text alone', () => {
    expect(parseRich('Two < three\n  & more')).toEqual({ segments: [{ type: 'text', text: 'Two < three\n  & more' }], problems: [] });
  });

  it('splits inline code; a backtick without a partner, or across lines, is text', () => {
    expect(parseRich('Use `a  b` now').segments).toEqual([{ type: 'text', text: 'Use ' }, { type: 'code', text: 'a  b' }, { type: 'text', text: ' now' }]);
    expect(parseRich("It's 5` long").segments).toEqual([{ type: 'text', text: "It's 5` long" }]);
    expect(parseRich('one ` two\nthree ` four').segments).toHaveLength(1);
  });

  it('reads a fenced block with its tag, keeping the whitespace; the breaks around it are not text', () => {
    const r = parseRich(`Read this:\n${block('  var x = 5;\n\n\treturn x;', 'csharp')}\nThen answer.`);
    expect(r.problems).toEqual([]);
    expect(r.segments).toEqual([
      { type: 'text', text: 'Read this:' },
      { type: 'block', text: '  var x = 5;\n\n\treturn x;', lang: 'csharp' },
      { type: 'text', text: 'Then answer.' },
    ]);
  });

  it('handles Windows line breaks, two blocks in a row, and backticks inside a block', () => {
    const r = parseRich(`${block('a `b`')}\n${block('c')}`.replace(/\n/g, '\r\n'));
    expect(r.segments).toEqual([{ type: 'block', text: 'a `b`', lang: '' }, { type: 'block', text: 'c', lang: '' }]);
  });

  it('three backticks in the middle of a line are text', () => {
    expect(parseRich(`Type ${FENCE} to start`).problems).toEqual([]);
  });

  it('reports an unclosed fence and an empty block', () => {
    expect(parseRich(`${FENCE}js\nlet a;`).problems).toEqual(['unclosed-fence']);
    expect(parseRich(`${FENCE}x${FENCE}`).problems).toEqual(['unclosed-fence']);
    expect(parseRich(block('  \n ')).problems).toEqual(['empty-block']);
    expect(parseRich(`${FENCE}\n${FENCE}`).problems).toEqual(['empty-block']);
  });

  it('plainPreview gives one line without backticks or fences', () => {
    expect(plainPreview(`What does \`f\` print?\n${block('f(1)\nf(2)', 'js')}`)).toBe('What does f print? f(1) f(2)');
  });
});

const card = (over: Partial<Flashcard>): Flashcard => ({
  id: 'c-alpha-0001',
  topicIds: ['alpha-t'],
  type: 'term',
  front: 'Front',
  back: 'Back',
  image: null,
  relatedQuestionIds: [],
  sources: [{ file: 'source/sample/x.pdf', locator: 'slide 1' }],
  status: 'verified',
  ...over,
});

function pack(): Pack {
  const p = makePack({ alpha: 3 }, { groups: 1, questionCount: 3 });
  p.questions[0].note = 'A note';
  p.flashcards = [card({})];
  return p;
}

const broken: [string, (p: Pack, text: string) => void][] = [
  ['questions.q-alpha-0001.stem', (p, t) => (p.questions[0].stem = t)],
  ['questions.q-alpha-0001.note', (p, t) => (p.questions[0].note = t)],
  ['questions.q-alpha-0001.options.B.text', (p, t) => (p.questions[0].options[1].text = t)],
  ['questions.q-alpha-0001.options.C.explanation', (p, t) => (p.questions[0].options[2].explanation = t)],
  ['scenarios.sc-alpha-0.text', (p, t) => (p.scenarios[0].text = t)],
  ['flashcards.c-alpha-0001.front', (p, t) => (p.flashcards![0].front = t)],
  ['flashcards.c-alpha-0001.back', (p, t) => (p.flashcards![0].back = t)],
];

describe('code rules on import', () => {
  it.each(broken)('%s: an unclosed fence and an empty block are errors', (path, set) => {
    const open = pack();
    set(open, `Look:\n${FENCE}js\nlet a;`);
    expect(checkPack(open).errors).toContainEqual({ path, message: expect.stringMatching(/not closed/) });
    const empty = pack();
    set(empty, block(''));
    expect(checkPack(empty).errors).toContainEqual({ path, message: expect.stringMatching(/empty/) });
  });

  it('a good code block is accepted', () => {
    const p = pack();
    for (const [, set] of broken) set(p, `Look:\n${block('let a;', 'js')}`);
    expect(checkPack(p).errors).toEqual([]);
  });

  it.each([`Fill: \`x = ____\``, block('x = ____')])('a cloze blank inside code is an error: %s', (front) => {
    const p = pack();
    p.flashcards = [card({ type: 'cloze', front, back: '1' })];
    expect(checkPack(p).errors).toContainEqual({ path: 'flashcards.c-alpha-0001.front', message: expect.stringMatching(/cannot be inside code/) });
  });

  it('a cloze blank next to code is fine, and underscores in a question are not a blank', () => {
    const p = pack();
    p.flashcards = [card({ type: 'cloze', front: `\`x\` is ____.\n${block('x = 1')}`, back: 'one' })];
    p.questions[0].stem = block('____ = 1');
    expect(checkPack(p).errors).toEqual([]);
  });

  it('can be left out, for packs the device already holds', () => {
    const p = pack();
    p.questions[0].stem = `${FENCE}js`;
    expect(parsePack(p).ok).toBe(false);
    expect(parsePack(p, { code: false }).ok).toBe(true);
  });
});
