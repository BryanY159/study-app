import { useMemo } from 'react';
import { level } from '../../engine/mastery';
import { nodeStats, sessionScore, topicStats } from '../../engine/progress';
import { useApp } from '../../state/AppProvider';
import { topicLabel } from '../components/Mastery';
import { SectionScoresLine } from '../components/SectionScoresLine';
import { useExpanded } from '../useExpanded';
import { useStartDrill } from '../useStartDrill';
import { Welcome } from './Welcome';

/** Home › All progress: every group and module, their topics, and the session history. */
export function ProgressPage() {
  const { ix, progress } = useApp();
  const start = useStartDrill();
  const open = useExpanded('progress', ix?.pack.packId ?? '');
  const data = useMemo(() => {
    if (!ix) return null;
    const attempts = progress.attempts.filter((a) => a.packId === ix.pack.packId);
    return { attempts, topics: new Map(topicStats(ix, attempts).map((t) => [t.topicId, t])) };
  }, [ix, progress.attempts]);

  if (!ix || !data) return <Welcome />;
  const { pack } = ix;
  const groups = ix.group.size
    ? [...ix.group.values()].map((g) => ({ id: g.id, name: g.name, moduleIds: g.moduleIds }))
    : [{ id: 'all', name: 'Overall', moduleIds: pack.modules.map((m) => m.id) }];
  const topicsOf = (moduleIds: readonly string[]) => moduleIds.flatMap((id) => ix.module.get(id)?.topics.map((t) => t.id) ?? []);
  const sessions = [...progress.sessions].reverse().map((s) => ({ s, score: sessionScore(s, progress.attempts) }));

  return (
    <main className="page narrow" data-testid="progress-page">
      <div className="page-head">
        <a href="#/" className="back" aria-label="Back">
          ‹
        </a>
        <h1>All progress</h1>
      </div>

      {groups.map((g) => {
        const total = nodeStats(ix, data.attempts, topicsOf(g.moduleIds));
        return (
          <section key={g.id} className="stack" data-testid="progress-group">
            <div className="card-head">
              <h2>
                {g.name}
                {total.seen ? ` · ${total.pct}%` : ''}
              </h2>
              <span className="small muted">
                {total.seen} of {total.available} seen
              </span>
            </div>
            {g.moduleIds.map((id) => {
              const m = ix.module.get(id);
              if (!m) return null;
              const st = nodeStats(ix, data.attempts, topicsOf([id]));
              const isOpen = open.isOpen(id);
              return (
                <div key={id} className="card rows">
                  <button type="button" className="module-row" aria-expanded={isOpen} onClick={() => open.toggle(id)}>
                    <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                    <span className="module-info">
                      <span className="card-head">
                        <strong>{m.name}</strong>
                        <strong>{st.seen ? `${st.pct}%` : '—'}</strong>
                      </span>
                      <span className="meter" aria-hidden="true">
                        <span style={{ width: `${st.pct}%` }} />
                      </span>
                      <span className="small muted">
                        {st.seen} of {st.available} seen
                      </span>
                    </span>
                  </button>
                  {isOpen &&
                    m.topics.map((t) => {
                      const s = data.topics.get(t.id)!;
                      const seen = nodeStats(ix, data.attempts, [t.id]);
                      return (
                        <button key={t.id} type="button" className="progress-topic" data-testid="progress-topic" aria-label={topicLabel(t.name, s)} onClick={() => start.topics([t.id])}>
                          <i className="swatch-square" data-level={level(s)} aria-hidden="true" />
                          <span>{t.name}</span>
                          <span className="small muted">
                            {seen.seen} of {seen.available}
                          </span>
                          <strong>{s.total ? `${s.pct}%` : '—'}</strong>
                        </button>
                      );
                    })}
                </div>
              );
            })}
          </section>
        );
      })}

      <section className="card">
        <h2>Session history</h2>
        {sessions.length === 0 && <p className="muted">No sessions yet.</p>}
        {sessions.map(({ s, score }) => (
          <div key={s.id} className="list-row" data-testid="session-row">
            <div>
              <div style={{ fontWeight: 500 }}>{s.mode === 'mock' && s.endedAt ? <a href={`#/mock/results/${s.id}`}>{s.label}</a> : s.label}</div>
              <div className="small muted">
                {new Date(s.startedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                {!s.endedAt && ' · not finished'}
              </div>
              <SectionScoresLine session={s} />
            </div>
            <span style={{ fontWeight: 600 }}>
              {score.correct}/{score.total}
            </span>
          </div>
        ))}
      </section>
    </main>
  );
}
