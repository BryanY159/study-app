import { useMemo, useState } from 'react';
import { capitalized, featuredOrigins, resolveSource, shortLabelOf, sourceParam } from '../../engine/origins';
import { mulberry32, randomSeed } from '../../engine/rng';
import { originStats } from '../../engine/progress';
import { buildDrill, drillPool, type DrillFilter, type DrillSource } from '../../engine/select';
import type { PackIndex } from '../../engine/packIndex';
import { useApp } from '../../state/AppProvider';
import { PracticeSwitch } from '../components/PracticeSwitch';
import { QuickStart } from '../components/QuickStart';
import { TopicTree } from '../components/TopicTree';
import { navigate, type Route } from '../router';
import { ancestorsOf, buildTree, type TreeNode } from '../topicTree';
import { useExpanded } from '../useExpanded';
import { Welcome } from './Welcome';

const COUNTS = [10, 20, 40] as const;

export function drillLabel(ix: PackIndex, topicIds: ReadonlySet<string>): string {
  const full: string[] = [];
  let partial = 0;
  for (const m of ix.pack.modules) {
    const on = m.topics.filter((t) => topicIds.has(t.id)).length;
    if (on === m.topics.length) full.push(m.name);
    else if (on > 0) partial += on;
  }
  const parts = [...full];
  if (partial) parts.push(`${partial} topic${partial === 1 ? '' : 's'}`);
  return `Drill · ${parts.join(' + ')}`;
}

export function DrillSetup({ route }: { route: Route }) {
  const { ix, progress, flags, updateProgress, startSession, setDrill } = useApp();
  const preset = route.query.get('topics')?.split(',').filter(Boolean);
  const [topics, setTopics] = useState<Set<string>>(() => new Set(preset?.length ? preset : ix ? [...ix.topic.keys()] : []));
  // Links: ?source=<origin id>&filter=unseen. "bank" names the first featured origin; the v2.3.0 link
  // ?filter=bank still means that origin, all of it.
  const [source, setSource] = useState<DrillSource>(() => {
    if (!ix) return 'all';
    const asked = resolveSource(ix.pack, route.query.get('filter') === 'bank' ? 'bank' : (route.query.get('source') ?? 'all'));
    return featuredOrigins(ix.pack).some((o) => o.id === asked) ? asked : 'all';
  });
  const [filter, setFilter] = useState<DrillFilter>(() => {
    const f = route.query.get('filter');
    return f === 'unseen' || f === 'missed' ? f : 'all';
  });
  const [count, setCount] = useState<number | 'all'>(20);
  const hideFlagged = progress.settings.hideFlagged;
  const tree = useMemo(() => (ix ? buildTree(ix) : []), [ix]);
  const presetOpen = useMemo(() => (preset?.length ? ancestorsOf(tree, new Set(preset)) : []), [tree, preset?.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const expanded = useExpanded('drill', ix?.pack.packId ?? '', presetOpen);

  const attempts = progress.attempts;
  const excludeIds = useMemo(
    () => new Set(hideFlagged ? flags.flags.map((f) => f.questionId) : []),
    [hideFlagged, flags.flags],
  );
  const featured = ix ? featuredOrigins(ix.pack) : [];
  const sources = featured.filter((o) => o.id === source || ix?.pack.questions.some((q) => q.origin === o.id));
  const chosen = featured.find((o) => o.id === source);
  const poolFor = (f: DrillFilter, ts: ReadonlySet<string>) => (ix ? drillPool(ix, attempts, { topicIds: ts, filter: f, source, count: 'all', excludeIds }) : []);
  const available = poolFor(filter, topics).length;

  if (!ix) return <Welcome />;

  // Questions available under a group, module or topic for the current filter (a question counts once).
  const allPool = poolFor(filter, new Set(ix.topic.keys()));
  const countFor = (node: TreeNode) => {
    const ids = new Set(node.topicIds);
    return allPool.filter((q) => q.topicIds.some((t) => ids.has(t))).length;
  };

  const start = () => {
    const qs = buildDrill(ix, attempts, { topicIds: topics, filter, source, count, excludeIds }, mulberry32(randomSeed()));
    if (!qs.length) return;
    const questionIds = qs.map((q) => q.id);
    const sessionId = startSession({ mode: 'drill', packId: ix.pack.packId, label: drillLabel(ix, topics), questionIds });
    setDrill({ sessionId, questionIds, index: 0, answers: {} });
    navigate('/drill/run');
  };
  const n = count === 'all' ? available : Math.min(count, available);
  // "Start drill · N study bank not seen yet"; with neither choice it stays "N questions".
  const noun = `question${n === 1 ? '' : 's'}`;
  const filterText = filter === 'unseen' ? 'not seen yet' : filter === 'missed' ? 'previously missed' : '';
  const startText = [n, chosen ? shortLabelOf(chosen) : '', filterText || (chosen || filter === 'all' ? noun : '')].filter((x) => x !== '').join(' ');

  return (
    <main className="page narrow practice">
      <h1 className="sr-only">Set up a drill</h1>
      <PracticeSwitch side="drill" />
      <QuickStart />
          {featured.map((origin) => {
            const { seen, total } = originStats(ix, attempts.filter((a) => a.packId === ix.pack.packId), origin.id);
            if (!total) return null;
            return (
              <div key={origin.id} className="card spread" data-testid="bank-tile">
                <div>
                  <h2 style={{ marginBottom: 4 }}>{origin.label}</h2>
                  <p data-testid="bank-progress">
                    {seen} / {total} worked through
                  </p>
                </div>
                <a
                  className="btn"
                  data-testid="drill-bank"
                  href={`#/drill?source=${sourceParam(ix.pack, origin.id)}&filter=unseen`}
                  onClick={() => {
                    setSource(origin.id);
                    setFilter('unseen');
                    setTopics(new Set(ix.topic.keys()));
                  }}
                >
                  Drill {shortLabelOf(origin)}
                </a>
              </div>
            );
          })}

      <section className="card stack">
        <div className="card-head">
          <h2>Or choose topics</h2>
          <button type="button" className="btn small" onClick={() => setTopics(new Set(ix.topic.keys()))}>
            Select all
          </button>
        </div>
          <TopicTree
            label="Topics"
            nodes={tree}
            expanded={expanded}
            selection={{ selected: topics, onChange: setTopics }}
            meta={(n) => <span aria-label={`${countFor(n)} questions`}>{countFor(n)}</span>}
          />
      </section>

      <section className="card stack-lg">
          <div className="stack" style={{ gap: 8 }}>
            <div style={{ fontWeight: 600 }}>Number of questions</div>
            <div className="row" style={{ gap: 8 }}>
              {COUNTS.map((c) => (
                <button key={c} type="button" className="btn seg" aria-pressed={count === c} onClick={() => setCount(c)}>
                  {c}
                </button>
              ))}
              <button type="button" className="btn seg" aria-pressed={count === 'all'} onClick={() => setCount('all')}>
                All ({available})
              </button>
            </div>
          </div>
          {sources.length > 0 && (
            <div className="stack" style={{ gap: 0 }} role="radiogroup" aria-label="Questions from">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Questions from</div>
              {[['all', 'All questions'], ...sources.map((o) => [o.id, `${capitalized(shortLabelOf(o))} only`])].map(([v, label]) => (
                <label key={v} className="check">
                  <input type="radio" name="source" checked={source === v} onChange={() => setSource(v)} />
                  {label}
                </label>
              ))}
            </div>
          )}
          <div className="stack" style={{ gap: 0 }} role="radiogroup" aria-label="Which ones">
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Which ones</div>
            {(
              [
                ['all', 'All'],
                ['unseen', 'Not seen yet'],
                ['missed', 'Previously missed'],
              ] as const
            ).map(([f, label]) => (
              <label key={f} className="check">
                <input type="radio" name="filter" checked={filter === f} onChange={() => setFilter(f)} />
                {label} <span className="muted">({poolFor(f, topics).length})</span>
              </label>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={hideFlagged}
              onChange={(e) => updateProgress((p) => ({ ...p, settings: { ...p.settings, hideFlagged: e.target.checked } }))}
            />
            Hide flagged questions
          </label>
      </section>

      <div className="pinned">
        <button type="button" className="btn primary big" disabled={n === 0} onClick={start}>
          Start drill · {startText}
        </button>
      </div>
    </main>
  );
}
