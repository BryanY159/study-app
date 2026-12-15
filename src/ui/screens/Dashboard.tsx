import { useMemo } from 'react';
import { dailyProgress, streak } from '../../engine/goals';
import { level, WEAK_BELOW, weakSpots } from '../../engine/mastery';
import { topicStats } from '../../engine/progress';
import { lastRecap } from '../../engine/recap';
import { useApp } from '../../state/AppProvider';
import { Legend, topicLabel } from '../components/Mastery';
import { SetAsideWarning } from '../components/SetAsideWarning';
import { BackupReminder } from '../components/SyncExport';
import { daysUntil, formatWhen } from '../dates';
import { useBreakpoint } from '../useBreakpoint';
import { useStartDrill } from '../useStartDrill';
import { Welcome } from './Welcome';

function GoalBar({ label, done, goal }: { label: string; done: number; goal: number }) {
  return (
    <div className="goal-row">
      <span>{label}</span>
      <div className="meter" role="progressbar" aria-label={`${label} today`} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(done, goal)}>
        <div style={{ width: `${goal ? Math.min(100, (done / goal) * 100) : 100}%` }} />
      </div>
      <span className="goal-count">
        {done}/{goal}
      </span>
    </div>
  );
}

export function Dashboard() {
  const { ix, progress, cards, now } = useApp();
  const wide = useBreakpoint() !== 'phone';
  const start = useStartDrill();
  const stats = useMemo(() => {
    if (!ix) return null;
    const attempts = progress.attempts.filter((a) => a.packId === ix.pack.packId);
    return { topics: topicStats(ix, attempts), recap: lastRecap(ix, progress) };
  }, [ix, progress]);

  if (!ix || !stats) return <Welcome />;
  const { pack } = ix;
  const today = dailyProgress(progress, cards, now());
  const days = streak(progress, cards, now());
  const byTopic = new Map(stats.topics.map((t) => [t.topicId, t]));
  const spots = weakSpots(stats.topics);
  const { recap } = stats;
  const exam = pack.examDate ? daysUntil(pack.examDate, now()) : null;
  const when = recap ? formatWhen(recap.session.endedAt ?? recap.session.startedAt, now()) : '';

  return (
    <main className="page home">
      <h1 className="sr-only">Welcome back</h1>
      <BackupReminder />
      <SetAsideWarning />
      <div className="home-grid">
        <div className="home-col">
          <section className="card" data-testid="goal">
            <div className="card-head">
              <h2>Today’s goal</h2>
              <span className="streak" data-testid="streak">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5" />
                </svg>
                {days}-day streak
              </span>
            </div>
            <GoalBar label="Cards" done={today.cards} goal={progress.settings.dailyCardGoal} />
            <GoalBar label="Drill" done={today.drills} goal={progress.settings.dailyDrillGoal} />
            {exam !== null && exam >= 0 && <span className="small muted">{exam === 0 ? 'Exam is today' : `Exam in ${exam} day${exam === 1 ? '' : 's'}`}</span>}
          </section>

          {recap && (
            <section className="card recap" data-testid="last-session">
              <div>
                <span className="small muted">Last session · {when === 'Today' || when === 'Yesterday' ? when.toLowerCase() : when}</span>
                <p>
                  <strong>
                    {recap.correct} of {recap.total}
                  </strong>{' '}
                  correct{recap.topicName ? ` · missed ${recap.missed.length} on ${recap.topicName}` : ''}
                </p>
              </div>
              {recap.missed.length > 0 && (
                <button type="button" className="btn" onClick={() => start.questions(recap.missed, `Drill · retry ${recap.missed.length}`)}>
                  Retry {recap.missed.length}
                </button>
              )}
            </section>
          )}

          {spots.length > 0 && (
            <section className="card rows" data-testid="topics">
              <h2>Weak spots</h2>
              {spots.map((t) => (
                <button key={t.topicId} type="button" className="spot" data-testid="topic-row" onClick={() => start.topics([t.topicId])}>
                  <span>{t.name}</span>
                  <span className={t.pct < WEAK_BELOW ? 'spot-pct low' : 'spot-pct'}>{t.pct}%</span>
                  <span className="muted" aria-hidden="true">
                    ›
                  </span>
                </button>
              ))}
            </section>
          )}
        </div>

        <section className="card mastery" data-testid="mastery">
          <div className="card-head">
            <h2>Mastery map</h2>
            <a href="#/progress">All progress ›</a>
          </div>
          {pack.modules.map((m) => (
            <div key={m.id} className="mastery-row">
              <span className="small muted">{m.name}</span>
              <div className={wide ? 'mastery-topics chips' : 'mastery-topics'}>
                {m.topics.map((t) => {
                  const s = byTopic.get(t.id)!;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className="topic-square"
                      data-level={level(s)}
                      aria-label={topicLabel(t.name, s)}
                      title={topicLabel(t.name, s)}
                      onClick={() => start.topics([t.id])}
                    >
                      {wide ? t.name : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <Legend />
        </section>
      </div>
    </main>
  );
}
