// The only markup a pack's text may use (v3.0): `inline code` and fenced code blocks. Everything
// else is plain text. One parser serves the validator and the screens, so they cannot disagree.
//
//   - A line that starts with ``` (indented or not) opens a block; the rest of that line is the
//     language tag. The next line that is only ``` closes it. ``` in the middle of a line is text.
//   - Inline code is a pair of single backticks on one line; a backtick without a partner is text.

export type RichSegment =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'block'; text: string; lang: string };

export type RichProblem = 'unclosed-fence' | 'empty-block';

const OPEN_FENCE = /^[ \t]*```(.*)$/;
const CLOSE_FENCE = /^[ \t]*```[ \t]*$/;
const INLINE = /`([^`\n]+)`/g;

function inlineSegments(text: string): RichSegment[] {
  const out: RichSegment[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push({ type: 'text', text: text.slice(at, m.index) });
    out.push({ type: 'code', text: m[1] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ type: 'text', text: text.slice(at) });
  return out;
}

/** Split text into plain, inline-code and block segments. An unclosed fence is left as plain text. */
export function parseRich(source: string): { segments: RichSegment[]; problems: RichProblem[] } {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const segments: RichSegment[] = [];
  const problems: RichProblem[] = [];
  let text: string[] = [];
  // The line breaks next to a fence belong to the fence: they are not repeated as text.
  const flush = () => {
    segments.push(...inlineSegments(text.join('\n')));
    text = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const open = OPEN_FENCE.exec(lines[i]);
    if (!open) {
      text.push(lines[i]);
      continue;
    }
    let end = i + 1;
    while (end < lines.length && !CLOSE_FENCE.test(lines[end])) end++;
    if (end === lines.length) {
      problems.push('unclosed-fence');
      text.push(...lines.slice(i));
      break;
    }
    flush();
    const code = lines.slice(i + 1, end).join('\n');
    if (!code.trim()) problems.push('empty-block');
    segments.push({ type: 'block', text: code, lang: open[1].trim() });
    i = end;
  }
  flush();
  return { segments, problems };
}

/** One line of plain text for shortened previews: the code stays, the backticks and fences go. */
export const plainPreview = (source: string): string =>
  parseRich(source)
    .segments.map((s) => (s.type === 'block' ? ` ${s.text} ` : s.text))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
