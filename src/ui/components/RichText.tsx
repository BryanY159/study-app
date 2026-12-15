import { Fragment } from 'react';
import { parseRich, type RichSegment } from '../../pack/richText';

// Pack text with its code. Everything is rendered as React text (never as HTML), and only with
// inline elements, so it can sit inside a paragraph or an answer button.

export function Segment({ s }: { s: RichSegment }) {
  if (s.type === 'text') return s.text;
  if (s.type === 'code') return <code className="code-inline">{s.text}</code>;
  return (
    <span className="code-block" data-testid="code-block">
      {s.lang && <span className="code-lang">{s.lang}</span>}
      {/* The only part that scrolls sideways. */}
      <code className="code-scroll">{s.text}</code>
    </span>
  );
}

export function RichText({ text }: { text: string }) {
  return parseRich(text).segments.map((s, i) => (
    <Fragment key={i}>
      <Segment s={s} />
    </Fragment>
  ));
}
