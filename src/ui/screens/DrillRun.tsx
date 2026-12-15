import { useCallback, useEffect, useRef, useState } from 'react';
import { isCorrect } from '../../engine/scoring';
import { newId, useApp } from '../../state/AppProvider';
import { RelatedCardsLink } from '../components/CardsTile';
import { FlagButton, KeyIdea, OptionFeedback, OptionPicker, QuestionMeta, Stem } from '../components/QuestionView';
import { useFlag } from '../components/useFlag';
import { arrowsActive, backToCurrent, chipStates, nextWhileViewing, prev, shownIndex, viewAt, type ChipState } from '../drillNav';
import { navigate } from '../router';

/**
 * FR-2: one question at a time, feedback right after answering.
 * FR-16: the jump list (behind the progress bar) and the arrow keys look back at earlier
 * questions, read-only (never answered twice), then "Back to current question".
 */
export function DrillRun() {
  const { ix, drill, setDrill, recordAttempts, endSession, progress } = useApp();
  const shownAt = useRef(Date.now());
  const at = drill ? shownIndex(drill) : 0;
  const viewing = drill?.viewing != null;
  const qid = drill?.questionIds[at];
  const q = qid ? ix?.question.get(qid) : undefined;
  const chosen = qid ? drill?.answers[qid] : undefined;
  const flag = useFlag(q, 'drill');
  const [jumping, setJumping] = useState(false);
  const [whyNot, setWhyNot] = useState<string | null>(null);
  const verdict = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  // After answering the live question, bring the feedback into view (on a phone it starts below the options).
  const liveChosen = drill ? drill.answers[drill.questionIds[drill.index]] : undefined;
  useEffect(() => {
    if (liveChosen) verdict.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [liveChosen]);

  useEffect(() => {
    if (!jumping) return;
    const onEscape = (e: KeyboardEvent) => e.key === 'Escape' && setJumping(false);
    window.addEventListener('keydown', onEscape);
    strip.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
    return () => window.removeEventListener('keydown', onEscape);
  }, [jumping]);

  useEffect(() => {
    shownAt.current = Date.now();
  }, [drill?.index]);

  const answer = useCallback(
    (key: string) => {
      // Only the live question can be answered, and only once.
      if (!drill || !q || !ix || chosen || drill.viewing != null) return;
      const pick = [key];
      // Saved immediately, so ending early or closing the tab keeps a partial session.
      recordAttempts([
        {
          id: newId('att'),
          questionId: q.id,
          packId: ix.pack.packId,
          sessionId: drill.sessionId,
          mode: 'drill',
          chosen: pick,
          correct: isCorrect(q, pick),
          at: new Date().toISOString(),
          ms: Date.now() - shownAt.current,
        },
      ]);
      setDrill({ ...drill, answers: { ...drill.answers, [q.id]: pick } });
    },
    [drill, q, ix, chosen, recordAttempts, setDrill],
  );

  const finish = useCallback(() => {
    if (drill) endSession(drill.sessionId);
    setDrill(null);
    navigate('/');
  }, [drill, endSession, setDrill]);

  /** Next: while viewing, step forward through earlier questions; on the live one, move the drill on. */
  const next = useCallback(() => {
    if (!drill) return;
    if (drill.viewing != null) return setDrill(nextWhileViewing(drill));
    if (!liveChosen) return;
    if (drill.index + 1 >= drill.questionIds.length) finish();
    else setDrill({ ...drill, index: drill.index + 1, viewing: null });
  }, [drill, liveChosen, finish, setDrill]);

  const previous = useCallback(() => drill && setDrill(prev(drill)), [drill, setDrill]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (flag.isOpen || jumping || e.ctrlKey || e.metaKey || e.altKey || !q || !drill) return;
      // Enter on a focused source link opens the link; it must not also move to the next question.
      if (e.key === 'Enter' && e.target instanceof HTMLAnchorElement) return;
      const k = e.key.toUpperCase();
      const byNumber = /^[1-9]$/.test(k) ? String.fromCharCode(64 + Number(k)) : null;
      const key = byNumber ?? (/^[A-Z]$/.test(k) && k !== 'F' ? k : null);
      if (!viewing && !chosen && key && q.options.some((o) => o.key === key)) {
        e.preventDefault();
        answer(key);
      } else if ((chosen || viewing) && e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (arrowsActive(drill) && e.key === 'ArrowLeft') {
        e.preventDefault();
        previous();
      } else if (arrowsActive(drill) && e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (k === 'F') {
        e.preventDefault();
        flag.open();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, drill, chosen, viewing, answer, next, previous, flag, jumping]);

  if (!drill || !ix || !q) {
    return (
      <main className="page narrow">
        <div className="card empty">
          <p>No drill in progress.</p>
          <p style={{ marginTop: 12 }}>
            <a className="btn primary" href="#/drill">
              Set up a drill
            </a>
          </p>
        </div>
      </main>
    );
  }

  const answered = drill.questionIds.filter((id) => drill.answers[id]);
  const correctSoFar = progress.attempts.filter((a) => a.sessionId === drill.sessionId && a.correct).length;
  const total = drill.questionIds.length;
  const right = chosen ? isCorrect(q, chosen) : null;
  const states = chipStates(drill, (id, c) => {
    const question = ix.question.get(id);
    return !!question && isCorrect(question, c);
  });
  const nextLabel = viewing ? 'Next →' : drill.index + 1 >= total ? 'Finish drill' : 'Next question';
  const correctKeys = q.options.filter((o) => o.correct).map((o) => o.key);
  const faded = chosen ? q.options.filter((o) => !o.correct && !chosen.includes(o.key)).map((o) => o.key) : [];
  const expandedAll = whyNot === q.id;

  return (
    <>
      <header className="run-header">
        <div className="inner">
          <button type="button" className="icon-btn" onClick={finish} aria-label="End drill">
            ✕
          </button>
          <button type="button" className="run-progress" onClick={() => setJumping(true)} aria-haspopup="dialog" title="Questions">
            <span data-testid="drill-position">
              <span className="sr-only">Question </span>
              {drill.index + 1} of {total}
            </span>
            <span data-testid="drill-correct"> · {correctSoFar} correct</span>
            <span className="progress">
              <span style={{ width: `${(100 * answered.length) / total}%` }} />
            </span>
          </button>
          <FlagButton flagged={flag.flagged} onClick={flag.open} />
        </div>
      </header>
      <main className="page narrow run">
        {viewing && (
          <div className="banner reviewing row" data-testid="reviewing">
            <span className="grow">Reviewing question {at + 1}</span>
            <button type="button" className="btn small primary" onClick={() => setDrill(backToCurrent(drill))}>
              Back to current question
            </button>
          </div>
        )}
        <QuestionMeta q={q} ix={ix} />
        <Stem q={q} ix={ix} />
        {chosen ? <OptionFeedback q={q} chosen={chosen} focused={!expandedAll} /> : <OptionPicker q={q} selected={null} onPick={answer} />}
        {(chosen || viewing) && (
          <div className="answer-panel" data-testid="answer-panel" ref={viewing ? undefined : verdict}>
            {chosen && (
              <>
                <p className={`verdict ${right ? 'ok' : 'bad'}`} role="status">
                  {right ? 'Correct' : `Not quite — it’s ${correctKeys.join(' and ')}`}
                </p>
                <KeyIdea q={q} />
                <div className="answer-links">
                  {!right && <RelatedCardsLink questionId={q.id} topicIds={q.topicIds} />}
                  {!expandedAll && faded.length > 0 && (
                    <button type="button" className="link-action" onClick={() => setWhyNot(q.id)}>
                      Why not {faded.length > 1 ? `${faded.slice(0, -1).join(', ')} or ${faded.at(-1)}` : faded[0]}?
                    </button>
                  )}
                </div>
              </>
            )}
            <button type="button" className="btn primary big" onClick={next} autoFocus={!viewing}>
              {nextLabel}
            </button>
          </div>
        )}
      </main>
      {jumping && (
        <div className="sheet-backdrop" onClick={() => setJumping(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Questions in this drill" onClick={(e) => e.stopPropagation()}>
            <div className="grabber" aria-hidden="true" />
            <QuestionStrip
              states={states}
              at={at}
              live={drill.index}
              stripRef={strip}
              onOpen={(n) => {
                setDrill(viewAt(drill, n));
                setJumping(false);
              }}
            />
          </div>
        </div>
      )}
      {flag.dialog}
    </>
  );
}

const CHIP_LABEL: Record<ChipState, string> = { correct: 'correct', incorrect: 'incorrect', current: 'on screen', 'not-yet': 'not answered yet' };

/** One numbered chip per question, colored by result. Answered ones open read-only; later ones are disabled. */
function QuestionStrip({
  states,
  at,
  live,
  onOpen,
  stripRef,
}: {
  states: ChipState[];
  at: number;
  live: number;
  onOpen: (i: number) => void;
  stripRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <nav className="qstrip grid" aria-label="Questions in this drill" ref={stripRef} data-testid="question-strip">
      {states.map((s, i) => (
        <button
          key={i}
          type="button"
          className={`qchip ${s}${i === live ? ' live' : ''}`}
          aria-current={i === at ? 'true' : undefined}
          aria-label={`Question ${i + 1}, ${CHIP_LABEL[s]}`}
          disabled={i > live}
          onClick={() => onOpen(i)}
        >
          {i + 1}
        </button>
      ))}
    </nav>
  );
}
