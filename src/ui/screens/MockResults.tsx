import { useState } from 'react';
import type { Question } from '../../pack/schema';
import { featuredOrigins, sourceParam } from '../../engine/origins';
import { plainPreview } from '../../pack/richText';
import { pct } from '../../engine/scoring';
import { sessionScore } from '../../engine/progress';
import { scoreSections, sectionTopicIds, weakestSectionIndex } from '../../engine/sections';
import { useApp } from '../../state/AppProvider';
import { KeyIdea, OptionFeedback, QuestionMeta, Stem } from '../components/QuestionView';
import { useFlag } from '../components/useFlag';
import { barClass } from '../barClass';
import { Welcome } from './Welcome';

/** Review rows shown before "See all". */
const FIRST_ROWS = 5;

export function MockResults({ sessionId }: { sessionId: string }) {
  const { ix, progress } = useApp();
  const [all, setAll] = useState(false);
  if (!ix) return <Welcome />;
  const session = progress.sessions.find((s) => s.id === sessionId);
  if (!session) {
    return (
      <main className="page narrow">
        <div className="card empty">That mock exam was not found.</div>
      </main>
    );
  }
  const attempts = new Map(progress.attempts.filter((a) => a.sessionId === sessionId).map((a) => [a.questionId, a]));
  const rows = session.questionIds.map((id, i) => ({ n: i + 1, q: ix.question.get(id), a: attempts.get(id) })).filter((r): r is typeof r & { q: Question } => !!r.q);
  const correct = rows.filter((r) => r.a?.correct).length;
  const total = rows.length;

  // Packs with exam sections: a score per section (saved with the session; older sessions are scored from the pack).
  const packSections = ix.pack.examBlueprint.sections;
  const sectionScores = packSections
    ? (session.sectionScores ?? scoreSections(ix, packSections, rows.map((r) => ({ questionId: r.q.id, correct: !!r.a?.correct }))))
    : null;
  const weakestSection = sectionScores ? weakestSectionIndex(sectionScores) : -1;

  const byModule = ix.pack.modules
    .map((m) => {
      const mine = rows.filter((r) => ix.moduleOf(r.q) === m.id);
      return { id: m.id, name: m.name, correct: mine.filter((r) => r.a?.correct).length, total: mine.length };
    })
    .filter((m) => m.total > 0);
  const missedByTopic = new Map<string, { wrong: number; total: number }>();
  for (const r of rows) {
    const t = r.q.topicIds[0];
    const s = missedByTopic.get(t) ?? { wrong: 0, total: 0 };
    s.total++;
    if (!r.a?.correct) s.wrong++;
    missedByTopic.set(t, s);
  }
  const mostMissed = [...missedByTopic.entries()].filter(([, s]) => s.wrong > 0).sort((a, b) => b[1].wrong - a[1].wrong || a[1].total - b[1].total).slice(0, 3);
  const used = session.endedAt ? new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime() : 0;

  // Missed first, each group in exam order.
  const review = [...rows.filter((x) => !x.a?.correct), ...rows.filter((x) => x.a?.correct)];

  // Against the mock of this pack finished just before this one.
  const before = progress.sessions
    .filter((s) => s.mode === 'mock' && s.packId === session.packId && s.endedAt && s.startedAt < session.startedAt)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .at(-1);
  const beforeScore = before ? sessionScore(before, progress.attempts) : null;
  const change = beforeScore?.total ? pct({ correct, total }) - pct(beforeScore) : null;
  const minutes = Math.max(1, Math.round(used / 60_000));

  return (
    <main className="page narrow results">
      <h1 className="sr-only">Mock results</h1>
      <section className="card stack">
        <div className="small muted">Mock exam · {new Date(session.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div>
        <div className="big-score">{pct({ correct, total })}%</div>
        <div data-testid="mock-score">
          {correct} of {total} correct · {minutes} min
        </div>
        {change !== null && (
          <div className="small muted" data-testid="score-change">
            {change > 0 ? '+' : ''}
            {change} points since last attempt
          </div>
        )}
      </section>

      <section className="card stack">
        <h2>{sectionScores ? 'By section' : 'By module'}</h2>
        {sectionScores ? (
          <div className="stack" data-testid="section-scores" style={{ gap: 10 }}>
            {sectionScores.map((sc, i) => {
              const sec = packSections?.find((x) => x.name === sc.name);
              const topics = sec ? sectionTopicIds(ix, sec) : [];
              // An origin section has no modules; a featured origin drills through its drill source.
              const origin = featuredOrigins(ix.pack).find((o) => sec?.origins?.includes(o.id));
              const drillHref = origin ? `#/drill?source=${sourceParam(ix.pack, origin.id)}` : topics.length ? `#/drill?topics=${topics.join(',')}` : null;
              return (
                <div key={sc.name} className={`section-row${i === weakestSection ? ' weakest' : ''}`} data-testid="section-row">
                  <span>
                    <strong>{sc.name}</strong>: {sc.correct} / {sc.total}, {pct(sc)}%
                    {i === weakestSection && <span className="chip warn" style={{ marginLeft: 8 }}>Weakest</span>}
                  </span>
                  {drillHref && (
                    <a className="btn small" href={drillHref} data-testid="drill-section">
                      Drill this section
                    </a>
                  )}
                  <div className="bar section-bar">
                    <div className={barClass(pct(sc))} style={{ width: `${pct(sc)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          byModule.map((m) => (
            <div key={m.id} className="bar-row">
              <span>{m.name}</span>
              <div className="bar">
                <div className={barClass(pct(m))} style={{ width: `${pct(m)}%` }} />
              </div>
              <span className="pct">
                {m.correct}/{m.total}
              </span>
            </div>
          ))
        )}
      </section>

      {mostMissed.length > 0 && (
        <section className="card recap-row" data-testid="missed-most">
          <span>
            Missed most: <strong>{mostMissed.map(([t]) => ix.topic.get(t)?.name).join(', ')}</strong>
          </span>
          <a className="btn" href={`#/drill?topics=${mostMissed.map(([t]) => t).join(',')}`}>
            Drill these
          </a>
        </section>
      )}

      <section className="stack">
        <h2>Review answers</h2>
        {(all ? review : review.slice(0, FIRST_ROWS)).map((x) => (
          <ReviewItem key={x.q.id} n={x.n} q={x.q} chosen={x.a?.chosen ?? []} correct={!!x.a?.correct} marked={session.marked.includes(x.q.id)} />
        ))}
        {!all && review.length > FIRST_ROWS && (
          <button type="button" className="link-action" onClick={() => setAll(true)}>
            See all {review.length} ›
          </button>
        )}
      </section>

      <a className="btn primary big" href="#/mock">
        Done
      </a>
    </main>
  );
}

function ReviewItem({ n, q, chosen, correct, marked }: { n: number; q: Question; chosen: string[]; correct: boolean; marked: boolean }) {
  const { ix } = useApp();
  const flag = useFlag(q, 'review');
  if (!ix) return null;
  const preview = plainPreview(q.stem);
  return (
    <details className="card" style={{ padding: '14px 18px' }}>
      <summary style={{ cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center', minHeight: 44 }}>
        <span className={`chip ${correct ? 'ok' : 'bad'}`} aria-label={correct ? 'Correct' : chosen.length ? 'Incorrect' : 'Unanswered'}>
          {correct ? '✓' : '✕'}
        </span>
        <strong>{n}</strong>
        <span className="review-stem">{preview}</span>
        {marked && <span className="chip">Marked</span>}
      </summary>
      <div className="stack-lg" style={{ marginTop: 16 }}>
        <QuestionMeta q={q} ix={ix} extra={<button type="button" className="btn small" onClick={flag.open}>{flag.flagged ? 'Edit flag' : 'Flag this question'}</button>} />
        <Stem q={q} ix={ix} />
        <OptionFeedback q={q} chosen={chosen} />
        <KeyIdea q={q} />
      </div>
      {flag.dialog}
    </details>
  );
}
