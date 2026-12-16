import { useMemo, useState } from 'react';
import { buildQueue, deckCounts, localDay, MAX_BOX, newCardsRatedToday, type QueueMode } from '../../engine/leitner';
import { mulberry32, randomSeed } from '../../engine/rng';
import { CARD_TYPES, cardsOf, type CardType, type Flashcard } from '../../pack/schema';
import { flaggedCardIds } from '../../engine/flags';
import { packReviews, schedulerStates } from '../../storage/cards';
import { useApp } from '../../state/AppProvider';
import { CARD_TYPE_LABEL } from '../components/CardFace';
import { minutesFor } from '../components/CardsTile';
import { Stepper, Switch } from '../components/Controls';
import { navigate, type Route } from '../router';
import { Welcome } from './Welcome';

const plural = (n: number) => `${n} card${n === 1 ? '' : 's'}`;

/** A row of filter chips. With nothing picked "All" is on; tapping chips narrows to them. */
function Chips<T extends string>({ label, options, picked, onPick }: { label: string; options: readonly (readonly [T, string])[]; picked: ReadonlySet<T>; onPick: (next: Set<T>) => void }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      <button type="button" className="filter-chip" aria-pressed={picked.size === 0} onClick={() => onPick(new Set())}>
        All
      </button>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          className="filter-chip"
          aria-pressed={picked.has(v)}
          onClick={() => {
            const next = new Set(picked);
            if (!next.delete(v)) next.add(v);
            onPick(next.size === options.length ? new Set() : next);
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** FR-11: what is due, how many new cards to add, filters, and where the cards sit. */
export function CardSetup({ route }: { route: Route }) {
  const { ix, cards, progress, flags, setCardRun, updateSettings, now } = useApp();
  const deck = useMemo(() => (ix ? cardsOf(ix.pack) : []), [ix]);
  const presetIds = route.query.get('ids')?.split(',').filter(Boolean) ?? null;
  const presetTopics = route.query.get('topics')?.split(',').filter(Boolean);
  const moduleOfCard = (c: Flashcard) => c.topicIds.map((t) => ix?.topic.get(t)?.moduleId);
  const [modules, setModules] = useState<Set<string>>(() => new Set(presetTopics?.flatMap((t) => ix?.topic.get(t)?.moduleId ?? [])));
  const [types, setTypes] = useState<Set<CardType>>(() => new Set());
  const [chosenNew, setChosenNew] = useState<number | null>(null);

  if (!ix) return <Welcome />;
  const packId = ix.pack.packId;
  if (!deck.length) {
    return (
      <main className="page narrow">
        <h1>Flashcards</h1>
        <div className="card empty">No cards in this pack</div>
      </main>
    );
  }

  const today = localDay(now());
  const states = schedulerStates(cards, packId, deck);
  const presetSet = presetIds ? new Set(presetIds) : null;
  const matching = deck.filter((c) =>
    presetSet ? presetSet.has(c.id) : (!modules.size || moduleOfCard(c).some((m) => m && modules.has(m))) && (!types.size || types.has(c.type)),
  );
  // "Skip flagged" is the setting Drill uses. Related-card links show their cards whatever it says.
  const skipFlagged = progress.settings.hideFlagged;
  const flagged = skipFlagged && !presetSet ? flaggedCardIds(packId, flags.flags) : null;
  const selected = flagged ? matching.filter((c) => !flagged.has(c.id)) : matching;
  const ids = selected.map((c) => c.id);
  const counts = deckCounts(ids, states, today);
  const newLeft = Math.max(0, progress.settings.newCardsPerDay - newCardsRatedToday(packReviews(cards, packId), today));
  const addNew = Math.min(chosenNew ?? newLeft, counts.new);
  /** The cards of a session; a new seed each call, so every session gets its own order. */
  const build = (mode: QueueMode) => buildQueue({ cardKeys: ids, states, mode, today, newLeft: addNew, rand: mulberry32(randomSeed()) });
  const reviewMode: QueueMode = presetSet ? 'cram' : 'due-new';
  const queue = build(reviewMode);
  // Flagged cards keep their box, so the chart shows them even while they are skipped.
  const boxes = Array.from({ length: MAX_BOX }, (_, i) => matching.filter((c) => states[c.id]?.box === i + 1).length);
  const moduleOptions = ix.pack.modules.filter((m) => deck.some((c) => moduleOfCard(c).includes(m.id))).map((m) => [m.id, m.name] as const);
  const typeOptions = CARD_TYPES.filter((t) => deck.some((c) => c.type === t)).map((t) => [t, CARD_TYPE_LABEL[t]] as const);

  const start = (mode: QueueMode) => {
    const q = build(mode);
    if (!q.length) return;
    setCardRun({ packId, mode, queue: q, pos: 0, flipped: false, rated: [], undo: null, startedAt: now().toISOString(), topicIds: [...new Set(selected.flatMap((c) => c.topicIds))] });
    navigate('/cards/run');
  };

  return (
    <main className="page narrow practice">
      <h1 className="sr-only">Flashcards</h1>
      <section className="card stack" data-testid="due-card">
        <h2>{presetSet ? `Related: ${plural(selected.length)}` : `Due today: ${plural(counts.due)}`}</h2>
        <span className="small muted">about {queue.length ? minutesFor(queue.length) : 0} min</span>
        {!presetSet && (
          <div className="card-head">
            <span>New cards to add</span>
            <Stepper label="New cards to add" value={addNew} max={counts.new} onChange={setChosenNew} />
          </div>
        )}
        <button type="button" className="btn primary big" disabled={!queue.length} onClick={() => start(reviewMode)} data-testid="start-cards">
          Start review · {plural(queue.length)}
        </button>
      </section>

      {!presetSet && (
        <>
          <Chips label="Topics" options={moduleOptions} picked={modules} onPick={setModules} />
          <Chips label="Card types" options={typeOptions} picked={types} onPick={setTypes} />
          <div className="skip-row">
            <span>Skip flagged</span>
            <Switch label="Skip flagged" checked={skipFlagged} onChange={(hideFlagged) => updateSettings({ hideFlagged })} />
          </div>
        </>
      )}

      <section className="card stack">
        <h2>Card boxes</h2>
        <div className="box-spread" data-testid="boxes">
          {boxes.map((n, i) => (
            <div key={i} className="box-col" aria-label={`Box ${i + 1}: ${plural(n)}`}>
              <strong>{n}</strong>
              <div className="box-bar" style={{ height: `${4 + (60 * n) / Math.max(1, ...boxes)}px` }} />
              <span className="small muted">{i + 1}</span>
            </div>
          ))}
        </div>
      </section>

      <button
        type="button"
        className="link-action study-all"
        disabled={!ids.length}
        data-testid="study-all"
        onClick={() => start('cram')}
      >
        Study all {plural(ids.length)} (ahead of schedule)
      </button>
    </main>
  );
}
