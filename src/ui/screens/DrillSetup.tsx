import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHIP_LABELS, CHIPS, chipPools, effectiveChip, effectiveCount, parseTyped, pickDrill, PRESETS, presetDisabled, type Count } from '../../engine/drillSetup';
import { capitalized, featuredOrigins, resolveSource, shortLabelOf } from '../../engine/origins';
import type { PackIndex } from '../../engine/packIndex';
import { mulberry32, randomSeed } from '../../engine/rng';
import { useApp } from '../../state/AppProvider';
import { PracticeSwitch } from '../components/PracticeSwitch';
import { TopicsSheet } from '../components/TopicsSheet';
import { navigate, type Route } from '../router';
import { ancestorsOf, buildTree, type TreeNode } from '../topicTree';
import { useDrillSettings, type DrillSettings } from '../useDrillSettings';
import { Welcome } from './Welcome';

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
  const { ix } = useApp();
  // Keyed by pack, so switching packs loads that pack's own settings.
  return ix ? <Setup key={ix.pack.packId} ix={ix} route={route} /> : <Welcome />;
}

/**
 * Links: ?topics=a,b and ?source=<origin id>&filter=unseen|missed. "bank" names the first featured
 * origin; the v2.3.0 link ?filter=bank still means that origin, all of it.
 */
function fromLink(ix: PackIndex, route: Route, saved: DrillSettings): DrillSettings {
  const topics = route.query.get('topics')?.split(',').filter(Boolean);
  const filter = route.query.get('filter');
  const source = route.query.get('source');
  if (!topics?.length && !filter && !source) return saved;
  return {
    ...saved,
    topics: topics?.length ? topics : null,
    chip: filter === 'unseen' || filter === 'missed' ? filter : 'all',
    source: resolveSource(ix.pack, filter === 'bank' ? 'bank' : (source ?? 'all')),
  };
}

function Setup({ ix, route }: { ix: PackIndex; route: Route }) {
  const { progress, flags, updateProgress, startSession, setDrill } = useApp();
  const [settings, change] = useDrillSettings(ix.pack.packId, (saved) => fromLink(ix, route, saved));
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [seed] = useState(randomSeed);
  const row = useRef<HTMLButtonElement>(null);
  const skipFlagged = progress.settings.hideFlagged;

  const allIds = useMemo(() => [...ix.topic.keys()], [ix]);
  const selected = useMemo(() => {
    const kept = settings.topics?.filter((t) => ix.topic.has(t));
    return new Set(kept ?? allIds);
  }, [settings.topics, ix, allIds]);
  const tree = useMemo(() => buildTree(ix), [ix]);
  const presetOpen = useMemo(() => {
    const linked = route.query.get('topics')?.split(',').filter(Boolean);
    return linked?.length ? ancestorsOf(tree, new Set(linked)) : [];
  }, [tree, route]);

  const featured = featuredOrigins(ix.pack).filter((o) => ix.pack.questions.some((q) => q.origin === o.id));
  const source = featured.some((o) => o.id === settings.source) ? settings.source : 'all';
  // `everywhere` is the pool of every topic, for the numbers beside the tree rows.
  const { pools, everywhere } = useMemo(() => {
    const input = { source, skipFlagged, attempts: progress.attempts, flags: flags.flags };
    return { pools: chipPools(ix, { ...input, topicIds: selected }), everywhere: chipPools(ix, { ...input, topicIds: new Set(allIds) }).all };
  }, [ix, selected, allIds, source, skipFlagged, progress.attempts, flags.flags]);

  const chip = effectiveChip(settings.chip, pools);
  useEffect(() => {
    if (chip !== settings.chip) change({ chip });
  }, [chip, settings.chip, change]);

  const pool = pools[chip];
  const preset = effectiveCount(settings.preset, pool.length);
  const custom = settings.custom === null || !pool.length ? null : Math.min(settings.custom, pool.length);
  const count: Count = typed === null ? (custom ?? preset) : (parseTyped(typed, pool.length) ?? preset);
  // Picked ahead of Start, so the button states the real number (scenario sets can add a few).
  const picked = useMemo(() => pickDrill(pool, count, mulberry32(seed)), [pool, count, seed]);

  const commitTyped = () => {
    if (typed === null) return;
    change({ custom: parseTyped(typed, pool.length) });
    setTyped(null);
  };
  const choosePreset = (p: Count) => {
    setTyped(null);
    change({ preset: p, custom: null });
  };
  const setTopics = (next: Set<string>) => change({ topics: next.size === allIds.length ? null : [...next] });
  const close = useCallback(() => {
    setOpen(false);
    row.current?.focus();
  }, []);

  const countFor = (node: TreeNode) => {
    const ids = new Set(node.topicIds);
    return everywhere.filter((q) => q.topicIds.some((t) => ids.has(t))).length;
  };
  const start = () => {
    if (!picked.length) return;
    const questionIds = picked.map((q) => q.id);
    const label = chip === 'flagged' ? 'Drill · flagged' : drillLabel(ix, selected);
    const sessionId = startSession({ mode: 'drill', packId: ix.pack.packId, label, questionIds });
    setDrill({ sessionId, questionIds, index: 0, answers: {} });
    navigate('/drill/run');
  };

  const inTopics = pools.all.length;
  const typing = typed !== null || custom !== null;
  const questions = (n: number) => `${n} question${n === 1 ? '' : 's'}`;

  return (
    <main className="page narrow practice">
      <h1 className="sr-only">Set up a drill</h1>
      <PracticeSwitch side="drill" />

      <button ref={row} type="button" className="card topics-row" aria-haspopup="dialog" data-testid="topics-row" onClick={() => setOpen(true)}>
        <span className="topics-what">
          <span className="small muted">Topics</span>
          <strong>{selected.size === allIds.length ? 'All topics' : `${selected.size} of ${allIds.length} topics`}</strong>
        </span>
        <span className="muted">{questions(inTopics)}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>

      <section className="card stack">
        <h2>Which ones</h2>
        {featured.length > 0 && (
          <div className="pick-row" role="radiogroup" aria-label="Questions from">
            {[{ id: 'all', label: 'All sources' }, ...featured.map((o) => ({ id: o.id, label: capitalized(shortLabelOf(o)) }))].map((o) => (
              <label key={o.id} className="pick">
                <input type="radio" name="source" checked={source === o.id} onChange={() => change({ source: o.id })} />
                <span>{o.label}</span>
              </label>
            ))}
          </div>
        )}
        <div className="pick-row" role="radiogroup" aria-label="Which ones">
          {CHIPS.map((c) => (
            <label key={c} className="pick">
              <input type="radio" name="chip" checked={chip === c} disabled={!pools[c].length} onChange={() => change({ chip: c })} />
              <span>
                {CHIP_LABELS[c]} <span className="pick-count">{pools[c].length}</span>
              </span>
            </label>
          ))}
        </div>
        {chip !== 'flagged' && (
          <div className="skip-row">
            <span>Skip flagged</span>
            <button
              type="button"
              role="switch"
              className="switch"
              aria-label="Skip flagged"
              aria-checked={skipFlagged}
              onClick={() => updateProgress((p) => ({ ...p, settings: { ...p.settings, hideFlagged: !p.settings.hideFlagged } }))}
            >
              <span />
            </button>
          </div>
        )}
      </section>

      <section className="card stack">
        <h2>How many</h2>
        <div className="how-many">
          <div className="pick-row" role="radiogroup" aria-label="How many">
            {[...PRESETS, 'all' as const].map((p) => (
              <label key={p} className="pick">
                <input
                  type="radio"
                  name="count"
                  checked={!typing && preset === p}
                  disabled={p !== 'all' && presetDisabled(p, pool.length)}
                  onChange={() => choosePreset(p)}
                />
                <span>{p === 'all' ? `All ${pool.length}` : p}</span>
              </label>
            ))}
          </div>
          <input
            type="text"
            inputMode="numeric"
            className={`text-input other-count${typing ? ' on' : ''}`}
            aria-label="Other number of questions"
            placeholder="Other"
            value={typed ?? custom ?? ''}
            disabled={!pool.length}
            onChange={(e) => setTyped(e.target.value)}
            onBlur={commitTyped}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </div>
      </section>

      <div className="pinned">
        <button type="button" className="btn primary big" disabled={!picked.length} onClick={start}>
          Start drill · {questions(picked.length)}
        </button>
      </div>

      {open && (
        <TopicsSheet
          packId={ix.pack.packId}
          nodes={tree}
          presetOpen={presetOpen}
          selected={selected}
          onChange={setTopics}
          allIds={allIds}
          countFor={countFor}
          total={inTopics}
          onClose={close}
        />
      )}
    </main>
  );
}
