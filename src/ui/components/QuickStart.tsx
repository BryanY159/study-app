import { useMemo } from 'react';
import { WEAK_BELOW, weakSpots } from '../../engine/mastery';
import { topicStats } from '../../engine/progress';
import { drillPool } from '../../engine/select';
import { useApp } from '../../state/AppProvider';
import { useStartDrill } from '../useStartDrill';

/** The four one-tap drills above the topic list. */
export function QuickStart() {
  const { ix, progress, flags } = useApp();
  const start = useStartDrill();
  const data = useMemo(() => {
    if (!ix) return null;
    const attempts = progress.attempts.filter((a) => a.packId === ix.pack.packId);
    const excludeIds = new Set(progress.settings.hideFlagged ? flags.flags.map((f) => f.questionId) : []);
    const all = { topicIds: new Set(ix.topic.keys()), count: 'all' as const, excludeIds };
    const stats = topicStats(ix, attempts);
    return {
      spots: weakSpots(stats).map((t) => t.topicId),
      under: stats.filter((t) => weakSpots([t]).length && t.pct < WEAK_BELOW).length,
      unseen: drillPool(ix, attempts, { ...all, filter: 'unseen' }).length,
      missed: drillPool(ix, attempts, { ...all, filter: 'missed' }).length,
      flagged: [...new Set(flags.flags.filter((f) => f.packId === ix.pack.packId && f.itemType === 'question' && ix.question.has(f.questionId)).map((f) => f.questionId))],
    };
  }, [ix, progress.attempts, progress.settings.hideFlagged, flags.flags]);
  if (!data) return null;

  const tiles = [
    { id: 'weak', name: 'Weak spots', detail: `${data.under} under ${WEAK_BELOW}%`, off: !data.spots.length, go: () => start.topics(data.spots) },
    { id: 'unseen', name: 'Not seen yet', detail: `${data.unseen}`, off: !data.unseen, go: () => start.filtered('unseen') },
    { id: 'missed', name: 'Missed', detail: `${data.missed}`, off: !data.missed, go: () => start.filtered('missed') },
    { id: 'flagged', name: 'Flagged', detail: `${data.flagged.length}`, off: !data.flagged.length, go: () => start.questions(data.flagged.slice(0, 20), 'Drill · flagged') },
  ];
  return (
    <div className="quick-tiles">
      {tiles.map((t) => (
        <button key={t.id} type="button" className={`quick-tile ${t.id}`} data-testid={`quick-${t.id}`} disabled={t.off} onClick={t.go}>
          <strong>{t.name}</strong>
          <span className="small">{t.detail}</span>
        </button>
      ))}
    </div>
  );
}
