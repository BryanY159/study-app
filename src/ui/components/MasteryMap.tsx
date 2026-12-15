import { useEffect, useState, type SyntheticEvent } from 'react';
import { level } from '../../engine/mastery';
import type { TopicStat } from '../../engine/progress';
import type { Pack } from '../../pack/schema';
import { useExpanded } from '../useExpanded';
import { Legend, topicLabel } from './Mastery';

interface Tip {
  text: string;
  x: number;
  y: number;
}

/**
 * Home's mastery map: one square per topic, grouped by module. The tooltip is positioned against the
 * window so the card's own scrolling can't clip it. Mount with key={packId}: the folded modules are per pack.
 */
export function MasteryMap({ pack, stats, onTopic }: { pack: Pack; stats: TopicStat[]; onTopic: (topicId: string) => void }) {
  // The remembered set holds the folded modules, so a module nobody touched shows its squares.
  const folded = useExpanded('mastery-folded', pack.packId);
  const [tip, setTip] = useState<Tip | null>(null);
  const byTopic = new Map(stats.map((t) => [t.topicId, t]));

  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [tip]);

  const show = (text: string) => (e: SyntheticEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ text, x: r.left + r.width / 2, y: r.top });
  };
  const hide = () => setTip(null);
  // Kept inside the window: half the widest tooltip from either edge.
  const half = Math.min(130, window.innerWidth / 2 - 8);

  return (
    <section className="card mastery" data-testid="mastery">
      <div className="card-head">
        <h2>Mastery map</h2>
        <a href="#/progress">All progress ›</a>
      </div>
      <div className="mastery-list">
        {pack.modules.map((m) => {
          const open = !folded.isOpen(m.id);
          return (
            <div key={m.id} className="mastery-row">
              <button type="button" className="mastery-module" aria-expanded={open} onClick={() => folded.toggle(m.id)}>
                <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                <span>{m.name}</span>
              </button>
              {open && (
                <div className="mastery-topics">
                  {m.topics.map((t) => {
                    const s = byTopic.get(t.id)!;
                    const label = topicLabel(t.name, s);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className="topic-square"
                        data-level={level(s)}
                        aria-label={label}
                        onMouseEnter={show(label)}
                        onFocus={show(label)}
                        onMouseLeave={hide}
                        onBlur={hide}
                        onClick={() => onTopic(t.id)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Legend />
      {tip && (
        // The square's accessible name already says this.
        <div className="tooltip" role="tooltip" aria-hidden="true" style={{ left: Math.max(half + 8, Math.min(tip.x, window.innerWidth - half - 8)), top: tip.y }}>
          {tip.text}
        </div>
      )}
    </section>
  );
}
