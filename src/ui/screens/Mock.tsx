import { useShortcuts } from '../useShortcuts';
import { PracticeSwitch } from '../components/PracticeSwitch';
import { sessionScore } from '../../engine/progress';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { assembleMock } from '../../engine/mock';
import { mulberry32, randomSeed } from '../../engine/rng';
import { isCorrect } from '../../engine/scoring';
import { scoreSections } from '../../engine/sections';
import type { PackIndex } from '../../engine/packIndex';
import type { ActiveMock, Attempt, ProgressDoc } from '../../storage/docs';
import { useApp } from '../../state/AppProvider';
import { arrangementFor, restore, type Arrangement } from '../compare';
import { AnswerChoices } from '../components/AnswerChoices';
import { QuestionMeta, Stem } from '../components/QuestionView';
import { navigate } from '../router';
import { useBreakpoint } from '../useBreakpoint';
import { Welcome } from './Welcome';

export function remainingMs(m: ActiveMock, now = Date.now()): number | null {
  if (m.timeLimitMinutes === null) return null;
  return Math.max(0, new Date(m.startedAt).getTime() + m.timeLimitMinutes * 60_000 - now);
}

export const formatClock = (ms: number): string => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Score a mock: every question gets an attempt; blanks count as wrong (FR-3).
 * Returns the progress doc with the attempts added, the session closed and the active mock cleared.
 */
export function submitMock(p: ProgressDoc, ix: PackIndex, now = new Date()): ProgressDoc {
  const m = p.activeMock;
  if (!m) return p;
  const elapsed = now.getTime() - new Date(m.startedAt).getTime();
  const each = Math.round(elapsed / Math.max(m.questionIds.length, 1));
  const attempts: Attempt[] = m.questionIds.flatMap((id) => {
    const q = ix.question.get(id);
    if (!q) return [];
    const a = m.answers[id];
    const chosen = a ? [a] : [];
    return [{ id: `${m.sessionId}|${id}`, questionId: id, packId: m.packId, sessionId: m.sessionId, mode: 'mock' as const, chosen, correct: isCorrect(q, chosen), at: now.toISOString(), ms: each }];
  });
  // Packs with exam sections also keep each section's score with the session (history, comparing mocks).
  const sections = ix.pack.examBlueprint.sections;
  const sectionScores = sections ? scoreSections(ix, sections, attempts.map((a) => ({ questionId: a.questionId, correct: a.correct }))) : undefined;
  return {
    ...p,
    attempts: [...p.attempts, ...attempts],
    sessions: p.sessions.map((s) => (s.id === m.sessionId ? { ...s, endedAt: now.toISOString(), marked: m.marked, ...(sectionScores ? { sectionScores } : {}) } : s)),
    activeMock: null,
  };
}

/**
 * I-5: drop questions the active pack no longer has (retired in an update), keeping her
 * answers to the rest. Returns the same object when nothing is missing, null when nothing is left.
 */
export function repairActiveMock(m: ActiveMock, ix: PackIndex): ActiveMock | null {
  const keep = m.questionIds.filter((id) => ix.question.has(id));
  if (keep.length === m.questionIds.length) return m;
  if (!keep.length) return null;
  const currentId = m.questionIds.slice(m.current).find((id) => ix.question.has(id)) ?? keep[keep.length - 1];
  return {
    ...m,
    questionIds: keep,
    answers: Object.fromEntries(Object.entries(m.answers).filter(([id]) => ix.question.has(id))),
    marked: m.marked.filter((id) => ix.question.has(id)),
    current: keep.indexOf(currentId),
  };
}

/** End an unfinished exam without scoring it. */
export const discardMock = (p: ProgressDoc, now = new Date()): ProgressDoc =>
  p.activeMock
    ? { ...p, sessions: p.sessions.map((s) => (s.id === p.activeMock!.sessionId ? { ...s, endedAt: now.toISOString() } : s)), activeMock: null }
    : p;

export function MockStart() {
  const { ix, progress, flags, startSession, updateProgress } = useApp();
  const [showTimer, setShowTimer] = useState(progress.settings.showMockTimer);
  if (!ix) return <Welcome />;
  const bp = ix.pack.examBlueprint;
  const active = progress.activeMock;

  const start = () => {
    const exclude = new Set(progress.settings.hideFlagged ? flags.flags.map((f) => f.questionId) : []);
    const { questions, warnings } = assembleMock(ix, bp, mulberry32(randomSeed()), exclude);
    if (!questions.length) return;
    const questionIds = questions.map((q) => q.id);
    // Every mock is timed; the checkbox only decides whether the countdown is shown.
    const timeLimitMinutes = bp.timeLimitMinutes;
    const sessionId = startSession({ mode: 'mock', packId: ix.pack.packId, label: 'Mock exam', questionIds, timeLimitMinutes });
    updateProgress((p) => ({
      ...p,
      activeMock: { sessionId, packId: ix.pack.packId, questionIds, answers: {}, marked: [], startedAt: new Date().toISOString(), timeLimitMinutes, current: 0, warnings, hideTimer: !showTimer },
    }));
    navigate('/mock/run');
  };

  const past = progress.sessions
    .filter((s) => s.mode === 'mock' && s.packId === ix.pack.packId && s.endedAt)
    .map((s) => ({ id: s.id, score: sessionScore(s, progress.attempts) }))
    .filter((s) => s.score.total > 0);
  const share = (s: { score: { correct: number; total: number } }) => s.score.correct / s.score.total;
  const last = past.at(-1);
  const best = past.reduce<typeof last>((b, s) => (!b || share(s) > share(b) ? s : b), undefined);

  return (
    <main className="page narrow practice">
      <h1 className="sr-only">Mock exam</h1>
      <PracticeSwitch side="mock" />
      {active ? (
        <section className="card stack">
          <h2>Exam in progress</h2>
          <p className="muted">
            {Object.values(active.answers).filter(Boolean).length} of {active.questionIds.length} answered
            {active.timeLimitMinutes !== null && !active.hideTimer && ` · ${formatClock(remainingMs(active) ?? 0)} left`}
          </p>
          <div className="row">
            <a className="btn primary big" href="#/mock/run">
              Resume exam
            </a>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                if (window.confirm('Discard this exam? Your answers in it will not be scored.')) updateProgress((p) => discardMock(p));
              }}
            >
              Discard this exam
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="card stack">
            <h2>Mock exam</h2>
            <p className="muted">
              {bp.questionCount} questions · {bp.timeLimitMinutes} minutes
            </p>
            {bp.sections?.map((s) => (
              <div key={s.name} className="list-row" data-testid="mock-section">
                <span>{s.name}</span>
                <span className="muted">{s.count}</span>
              </div>
            ))}
          </section>
          <div className="score-tiles">
            {(
              [
                ['Last attempt', last],
                ['Best', best],
              ] as const
            ).map(([label, s]) => (
              <div key={label} className="card" data-testid={label === 'Best' ? 'mock-best' : 'mock-last'}>
                <span className="small muted">{label}</span>
                {s ? <a href={`#/mock/results/${s.id}`}>{Math.round(share(s) * 100)}%</a> : <span>—</span>}
              </div>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" checked={showTimer} onChange={(e) => setShowTimer(e.target.checked)} />
            Show the timer while I work
          </label>
          <div className="pinned">
            <button type="button" className="btn primary big" onClick={start}>
              Start mock exam
            </button>
          </div>
        </>
      )}
    </main>
  );
}

export function MockRun() {
  const { ix, progress, updateProgress, packs, setActivePack, packName } = useApp();
  const saved = progress.activeMock;
  const samePack = !saved || !ix || saved.packId === ix.pack.packId;
  const repaired = saved && ix && samePack ? repairActiveMock(saved, ix) : saved;
  const m = samePack ? repaired : null;
  const [now, setNow] = useState(Date.now());
  const [confirming, setConfirming] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  // Compare turns off on leaving a question; its arrangement is saved with the exam.
  const [comparingId, setComparingId] = useState<string | null>(null);
  const phone = useBreakpoint() === 'phone';
  const qid = m?.questionIds[m.current];
  const q = qid ? ix?.question.get(qid) : undefined;

  const patch = useCallback(
    (fn: (m: ActiveMock) => ActiveMock) => updateProgress((p) => (p.activeMock ? { ...p, activeMock: fn(p.activeMock) } : p)),
    [updateProgress],
  );
  const submit = useCallback(() => {
    if (!ix || !m) return;
    const id = m.sessionId;
    updateProgress((p) => submitMock(p, ix));
    navigate(`/mock/results/${id}`);
  }, [ix, m, updateProgress]);

  // Save the repair (a retired question dropped), or close the exam if none of its questions are left.
  useEffect(() => {
    if (!saved || repaired === saved || !samePack) return;
    updateProgress((p) => (repaired ? { ...p, activeMock: repaired } : discardMock(p)));
  }, [saved, repaired, samePack, updateProgress]);

  const left = m ? remainingMs(m, now) : null;
  useEffect(() => {
    if (!m || m.timeLimitMinutes === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [m]);
  useEffect(() => {
    if (left === 0) submit();
  }, [left, submit]);

  const go = useCallback((i: number) => m && patch((x) => ({ ...x, current: Math.max(0, Math.min(x.questionIds.length - 1, i)) })), [m, patch]);
  useEffect(() => setComparingId(null), [qid]);
  const comparing = !!qid && comparingId === qid;
  const arrangement = arrangementFor(q?.options.map((o) => o.key) ?? [], qid ? m?.compare?.[qid] : undefined);
  const arrange = (next: Arrangement, crossedKey?: string) =>
    qid &&
    patch((x) => ({
      ...x,
      compare: { ...x.compare, [qid]: next },
      // Crossing out the chosen answer leaves the question unanswered.
      answers: crossedKey && x.answers[qid] === crossedKey ? { ...x.answers, [qid]: null } : x.answers,
    }));
  const pick = useCallback(
    (key: string) =>
      qid &&
      patch((x) => {
        const saved = x.compare?.[qid];
        // Only an answer key can pick a crossed-out answer: that brings it back.
        return { ...x, answers: { ...x.answers, [qid]: key }, ...(saved?.crossed.includes(key) ? { compare: { ...x.compare, [qid]: restore(saved, key) } } : {}) };
      }),
    [qid, patch],
  );
  const toggleMark = useCallback(
    () => qid && patch((x) => ({ ...x, marked: x.marked.includes(qid) ? x.marked.filter((id) => id !== qid) : [...x.marked, qid] })),
    [qid, patch],
  );

  useShortcuts((e) => {
    if (gridOpen || !m || !q) return;
    const k = e.key.toUpperCase();
    const byNumber = /^[1-9]$/.test(k) ? String.fromCharCode(64 + Number(k)) : null;
    const key = byNumber ?? (/^[A-E]$/.test(k) ? k : null);
    // Enter on a Compare control presses it; it must not also move to the next question.
    if (e.key === 'Enter' && e.target instanceof HTMLElement && e.target.closest('.answer-tool, .compare-toggle')) return;
    if (key && q.options.some((o) => o.key === key)) {
      if (!comparing || !arrangement.crossed.includes(key)) pick(key);
    }
    else if (e.key === 'ArrowRight' || e.key === 'Enter') go(m.current + 1);
    else if (e.key === 'ArrowLeft') go(m.current - 1);
    else if (k === 'M') toggleMark();
    else return;
    e.preventDefault();
  });

  if (!ix) return <Welcome />;
  if (saved && !samePack) {
    const other = packs.find((p) => p.packId === saved.packId);
    return (
      <main className="page narrow">
        <div className="card stack" data-testid="mock-other-pack">
          <p>This exam in progress uses another question pack{other ? ` (${packName(other)})` : ''}.</p>
          <div className="row">
            {other && (
              <button type="button" className="btn primary" onClick={() => setActivePack(other.packId)}>
                Switch to that pack
              </button>
            )}
            <button type="button" className="btn danger" onClick={() => updateProgress((p) => discardMock(p))}>
              Discard this exam
            </button>
          </div>
        </div>
      </main>
    );
  }
  if (!m || !q) {
    return (
      <main className="page narrow">
        <div className="card empty">
          <p>No mock exam in progress.</p>
          <p style={{ marginTop: 12 }}>
            <a className="btn primary" href="#/mock">
              Start a mock exam
            </a>
          </p>
        </div>
      </main>
    );
  }

  const answeredCount = m.questionIds.filter((id) => m.answers[id]).length;
  const unanswered = m.questionIds.length - answeredCount;
  const marked = m.marked.includes(q.id);
  const last = m.current === m.questionIds.length - 1;
  const timed = left !== null;
  const toggleTimer = () => patch((x) => ({ ...x, hideTimer: !x.hideTimer }));
  const grid = (
    <QuestionGrid
      m={m}
      unanswered={unanswered}
      confirming={confirming}
      onGo={(i) => {
        go(i);
        setGridOpen(false);
      }}
      onConfirm={setConfirming}
      onSubmit={submit}
    />
  );
  const choices = (
    <AnswerChoices
      q={q}
      selected={m.answers[q.id] ?? null}
      onPick={pick}
      comparing={comparing}
      onComparing={(on) => setComparingId(on ? q.id : null)}
      arrangement={arrangement}
      onArrange={arrange}
      keepView
    />
  );
  const actions = (
    <>
      <button type="button" className="btn mark" aria-pressed={marked} onClick={toggleMark}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill={marked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 3h12v18l-6-4-6 4z" />
        </svg>
        {marked ? 'Marked' : 'Mark'}
      </button>
      <button type="button" className="btn" onClick={() => go(m.current - 1)} disabled={m.current === 0} aria-label="Previous question">
        Back
      </button>
      <button type="button" className="btn primary grow" onClick={() => go(m.current + 1)} disabled={last} aria-label="Next question">
        Next
      </button>
    </>
  );

  return (
    <>
      <header className="run-header">
        <div className="inner">
          <a className="icon-btn" href="#/mock" aria-label="Leave exam">
            ✕
          </a>
          <div className="run-progress">
            <span data-testid="mock-position">
              <span className="sr-only">Question </span>
              {m.current + 1} of {m.questionIds.length}
            </span>
            <span> · {answeredCount} answered</span>
            <span className="progress">
              <span style={{ width: `${(100 * answeredCount) / m.questionIds.length}%` }} />
            </span>
          </div>
          {timed && (
            <button type="button" className="timer-pill" onClick={toggleTimer} aria-label={m.hideTimer ? 'Show timer' : 'Hide timer'}>
              {m.hideTimer ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              ) : (
                <span className={`timer${left < 5 * 60_000 ? ' low' : ''}`} role="timer" aria-label="Time remaining" data-testid="timer">
                  {formatClock(left)}
                </span>
              )}
            </button>
          )}
          {phone && (
            <button type="button" className="icon-btn" aria-label="All questions" aria-haspopup="dialog" aria-expanded={gridOpen} onClick={() => setGridOpen(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
              </svg>
            </button>
          )}
        </div>
      </header>
      <main className={phone ? 'page narrow run with-bottom-bar' : 'page run'}>
        {m.warnings.map((w) => (
          <div key={w} className="banner warn">
            {w}
          </div>
        ))}
        {phone ? (
          <>
            <QuestionMeta q={q} ix={ix} />
            <Stem q={q} ix={ix} />
            {choices}
          </>
        ) : (
          <div className="grid-aside mock-layout">
            <section className="card stack-lg">
              <QuestionMeta q={q} ix={ix} />
              <Stem q={q} ix={ix} />
              {choices}
              <div className="row mock-actions">{actions}</div>
            </section>
            <aside className="card stack mock-grid-col">{grid}</aside>
          </div>
        )}
      </main>
      {phone && (
        <div className="bottom-bar mock-actions" data-testid="bottom-bar">
          {actions}
        </div>
      )}
      {phone && gridOpen && (
        <GridSheet
          onClose={() => setGridOpen(false)}
          summary={timed && !m.hideTimer ? `${formatClock(left)} left` : `${answeredCount} of ${m.questionIds.length} answered`}
          current={m.current + 1}
        >
          {grid}
        </GridSheet>
      )}
    </>
  );
}

/** The question grid with its legend and Submit: in the side column, or inside the phone sheet. */
function QuestionGrid({
  m,
  unanswered,
  confirming,
  onGo,
  onConfirm,
  onSubmit,
}: {
  m: ActiveMock;
  unanswered: number;
  confirming: boolean;
  onGo: (i: number) => void;
  onConfirm: (v: boolean) => void;
  onSubmit: () => void;
}) {
  const list = (ids: readonly string[]) => ids.map((id) => m.questionIds.indexOf(id) + 1).sort((a, b) => a - b).join(', ');
  return (
    <>
      <div className="legend">
        <span>
          <i className="legend-answered" />
          Answered ({m.questionIds.length - unanswered})
        </span>
        <span>
          <i />
          Not answered ({unanswered})
        </span>
        <span>
          <i className="legend-marked" />
          Marked for review ({m.marked.length})
        </span>
      </div>
      <div className="navgrid" data-testid="navgrid">
        {m.questionIds.map((id, i) => {
          const cls = ['navcell', m.answers[id] ? 'answered' : '', m.marked.includes(id) ? 'marked' : '', i === m.current ? 'current' : ''].join(' ');
          return (
            <button
              key={id}
              type="button"
              className={cls}
              onClick={() => onGo(i)}
              aria-current={i === m.current ? 'true' : undefined}
              aria-label={`Question ${i + 1}${m.answers[id] ? ', answered' : ''}${m.marked.includes(id) ? ', marked' : ''}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      {confirming ? (
        <div className="stack" style={{ gap: 8 }} data-testid="submit-confirm">
          <p className="small">Unanswered: {unanswered ? list(m.questionIds.filter((id) => !m.answers[id])) : 'none'}</p>
          <p className="small">Marked: {m.marked.length ? list(m.marked) : 'none'}</p>
          <button type="button" className="btn primary" onClick={onSubmit}>
            Yes, submit
          </button>
          <button type="button" className="btn" onClick={() => onConfirm(false)}>
            Keep working
          </button>
        </div>
      ) : (
        <button type="button" className="btn primary big" onClick={() => onConfirm(true)}>
          Submit exam…
        </button>
      )}
    </>
  );
}

/** Phone: the question grid in a panel that slides up. Traps focus; Esc or a backdrop tap closes it. */
function GridSheet({ children, onClose, summary, current }: { children: ReactNode; onClose: () => void; summary: string; current: number }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = panel.current;
    el?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll<HTMLElement>('button:not([disabled])')];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose} data-testid="grid-sheet">
      <div ref={panel} className="sheet slide-up stack" role="dialog" aria-modal="true" aria-label="All questions" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" aria-hidden="true" />
        <div className="spread">
          <strong>All questions</strong>
          <span className="small muted">{summary}</span>
        </div>
        {children}
        <button type="button" className="btn" onClick={onClose}>
          Back to question {current}
        </button>
      </div>
    </div>
  );
}
