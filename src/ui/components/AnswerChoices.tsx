import { useEffect, useRef } from 'react';
import type { Question } from '../../pack/schema';
import { activeKeys, crossedKeys, crossOut, move, restore, type Arrangement } from '../compare';
import { useBreakpoint } from '../useBreakpoint';
import { OptionPicker } from './QuestionView';
import { RichText } from './RichText';

/**
 * The answers of an unanswered multiple-choice question, with the Compare toggle.
 * While comparing, each answer can be moved or crossed out. With `keepView` (mock exam) the
 * arrangement stays visible after Compare is turned off; otherwise the pack's own list returns.
 */
export function AnswerChoices({
  q,
  selected,
  onPick,
  comparing,
  onComparing,
  arrangement,
  onArrange,
  keepView = false,
}: {
  q: Question;
  selected: string | null;
  onPick: (key: string) => void;
  comparing: boolean;
  onComparing: (on: boolean) => void;
  arrangement: Arrangement;
  /** `crossed` is the key that was just crossed out, so a selection of it can be cleared. */
  onArrange: (next: Arrangement, crossed?: string) => void;
  keepView?: boolean;
}) {
  const laptop = useBreakpoint() === 'laptop';
  const root = useRef<HTMLDivElement>(null);
  // Moving, crossing out and restoring re-order the page: put focus back where it was being used.
  const focusNext = useRef<string[]>([]);
  useEffect(() => {
    for (const id of focusNext.current) {
      const el = root.current?.querySelector<HTMLButtonElement>(`[data-focus="${id}"]`);
      if (el && !el.disabled) {
        el.focus();
        break;
      }
    }
    focusNext.current = [];
  });

  const byKey = new Map(q.options.map((o) => [o.key, o]));
  const arranged = comparing || keepView;
  const active = arranged ? activeKeys(arrangement) : q.options.map((o) => o.key);
  const crossed = arranged ? crossedKeys(arrangement) : [];
  const [earlier, later] = laptop ? ['left', 'right'] : ['up', 'down'];

  const arrange = (next: Arrangement, focus: string[], crossedKey?: string) => {
    focusNext.current = focus;
    onArrange(next, crossedKey);
  };

  return (
    <div className="answers" ref={root}>
      <div className="answers-head">
        <span className="answer-label">Answers</span>
        <button type="button" className="btn small compare-toggle" aria-pressed={comparing} onClick={() => onComparing(!comparing)}>
          Compare
        </button>
      </div>
      {!comparing ? (
        <OptionPicker q={q} keys={active} selected={selected} onPick={onPick} />
      ) : (
        <div className="options compare" role="radiogroup" aria-label="Answer choices">
          {active.map((key, i) => (
            <div key={key} className={`compare-option${selected === key ? ' selected' : ''}`} data-testid="compare-option">
              <div className="compare-head">
                <span className="key" aria-hidden="true">
                  {key}
                </span>
                {([-1, 1] as const).map((by) => {
                  const dir = by < 0 ? earlier : later;
                  const other = by < 0 ? later : earlier;
                  return (
                    <button
                      key={by}
                      type="button"
                      className="btn small answer-tool"
                      data-focus={`${dir}-${key}`}
                      aria-label={`Move ${key} ${dir}`}
                      disabled={by < 0 ? i === 0 : i === active.length - 1}
                      onClick={() => arrange(move(arrangement, key, by), [`${dir}-${key}`, `${other}-${key}`])}
                    >
                      <span aria-hidden="true">{{ up: '↑', down: '↓', left: '←', right: '→' }[dir]}</span>
                    </button>
                  );
                })}
                <span className="grow" />
                <button
                  type="button"
                  className="btn small answer-tool"
                  data-focus={`cross-${key}`}
                  aria-label={`Cross out ${key}`}
                  onClick={() => arrange(crossOut(arrangement, key), [`restore-${key}`], key)}
                >
                  Cross out
                </button>
              </div>
              <button type="button" role="radio" aria-checked={selected === key} className="compare-body" onClick={() => onPick(key)}>
                <span className="sr-only">{key}. </span>
                <span className="text">
                  <RichText text={byKey.get(key)!.text} />
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
      {crossed.map((key) => (
        <div key={key} className="crossed-row" data-testid="crossed-row">
          <span className="key">{key}</span>
          <s>Crossed out</s>
          <button type="button" className="btn small answer-tool" data-focus={`restore-${key}`} aria-label={`Restore ${key}`} onClick={() => arrange(restore(arrangement, key), [`cross-${key}`])}>
            Restore
          </button>
        </div>
      ))}
    </div>
  );
}
