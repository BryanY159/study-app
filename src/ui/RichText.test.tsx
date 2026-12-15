import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import { flagsToMarkdown } from '../engine/flags';
import type { Flashcard } from '../pack/schema';
import type { Flag } from '../storage/docs';
import { CardFace } from './components/CardFace';
import { FlagDialog } from './components/FlagDialog';
import { RichText } from './components/RichText';

afterEach(cleanup);

const card = (over: Partial<Flashcard>): Flashcard => ({
  id: 'c-a-0001',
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

describe('RichText', () => {
  it('keeps the whitespace of a block exactly and labels its language', () => {
    const { container } = render(<RichText text={'Look:\n```csharp\n  if (x)\n\t\ty();\n\n  z();\n```'} />);
    expect(container.querySelector('.code-lang')).toHaveTextContent('csharp');
    expect(container.querySelector('.code-scroll')!.textContent).toBe('  if (x)\n\t\ty();\n\n  z();');
  });

  it('has no label without a tag, and draws inline code', () => {
    const { container } = render(<RichText text={'Call `f( 1 )`\n```\nf\n```'} />);
    expect(container.querySelector('.code-inline')!.textContent).toBe('f( 1 )');
    expect(container.querySelector('.code-lang')).toBeNull();
  });

  it('never turns pack text into HTML, and supports no other Markdown', () => {
    const { container } = render(<RichText text={'**bold** <img src=x> `<b>x</b>`'} />);
    expect(container.querySelector('img, b, strong')).toBeNull();
    expect(container.textContent).toBe('**bold** <img src=x> <b>x</b>');
  });
});

describe('code on cards', () => {
  it('a cloze card draws its blank next to code, then fills it', () => {
    const c = card({ type: 'cloze', front: '`x` is ____.\n```js\nx = 1\n```', back: '`one`' });
    const { container, rerender } = render(<CardFace card={c} topicName="t" flipped={false} />);
    expect(screen.getByLabelText('blank')).toBeInTheDocument();
    expect(screen.getByTestId('code-block')).toHaveTextContent('x = 1');
    rerender(<CardFace card={c} topicName="t" flipped />);
    expect(container.querySelector('.cloze-answer .code-inline')).toHaveTextContent('one');
  });

  it('front and back both show blocks', () => {
    render(<CardFace card={card({ front: '```\na\n```', back: '```\nb\n```' })} topicName="t" flipped />);
    expect(screen.getAllByTestId('code-block')).toHaveLength(2);
  });
});

describe('shortened and exported text', () => {
  it('the flag dialog preview has no fences', () => {
    render(<FlagDialog item={{ kind: 'question', id: 'q-a-0001', text: 'What prints?\n```js\nlog(1)\n```' }} onSave={() => {}} onClose={() => {}} />);
    expect(screen.getByText('q-a-0001 · What prints? log(1)')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
  });

  it('a Markdown flag export keeps fences on their own lines', () => {
    const pack = makePack({ alpha: 1 }, { questionCount: 1 });
    const q = pack.questions[0];
    q.stem = 'What prints?\n```js\nlog(1)\n```';
    q.options[0].text = '```\n1\n```';
    const flag: Flag = { id: 'f1', packId: pack.packId, packVersion: 1, itemType: 'question', questionId: q.id, reason: 'typo', comment: '', mode: 'drill', source: 'user', createdAt: '2026-11-20T10:00:00.000Z', updatedAt: '' };
    const md = flagsToMarkdown([flag], [pack]);
    expect(md).toContain('**Stem:**\n\nWhat prints?\n```js\nlog(1)\n```');
    expect(md).toContain('- A.  ✅\n\n  ```\n  1\n  ```');
    expect(md).toContain(`- B. Option B of ${q.id}`);
  });
});
