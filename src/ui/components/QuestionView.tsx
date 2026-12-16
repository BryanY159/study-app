import { isUrlSource, levelsOf, originsOf, type FileSource, type Question, type UrlSource } from '../../pack/schema';
import type { PackIndex } from '../../engine/packIndex';
import { RichText } from './RichText';

/** "source/<set>/<unit>/reading-2/notes-part-3.txt" → "<Unit> · Reading 2 · Notes part 3" (the first folder is dropped). */
export function sourceLabel(s: FileSource): string {
  const parts = s.file.replace(/^source\//, '').split('/').slice(1);
  const pretty = parts.map((p) => {
    const words = p.replace(/\.(pdf|txt|png)$/i, '').replace(/-/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  });
  return `${pretty.join(' · ')} — ${s.locator}`;
}

export function SourceLink({ s }: { s: UrlSource }) {
  return (
    <a href={s.url} target="_blank" rel="noopener noreferrer">
      {s.title}
    </a>
  );
}

export function QuestionMeta({ q, ix, extra }: { q: Question; ix: PackIndex; extra?: React.ReactNode }) {
  const topic = ix.topic.get(q.topicIds[0]);
  const module = topic ? ix.module.get(topic.moduleId) : undefined;
  const origin = originsOf(ix.pack).find((o) => o.id === q.origin);
  return (
    <div className="row" style={{ gap: 8 }}>
      <span className="chip accent">
        {module?.name} · {topic?.name}
      </span>
      {origin?.featured && (
        <span className="chip bank" data-testid="bank-badge">
          {origin.label}
        </span>
      )}
      <span className="chip">{levelsOf(ix.pack).find((l) => l.id === q.level)?.label}</span>
      {origin && !origin.featured && <span className="chip practice">{origin.label}</span>}
      <span className="grow" />
      {extra}
    </div>
  );
}

export function Stem({ q, ix }: { q: Question; ix: PackIndex }) {
  const scenario = q.scenarioId ? ix.scenario.get(q.scenarioId) : undefined;
  return (
    <>
      {q.status === 'unconfirmed' && q.preflag && (
        <div className="banner warn" role="note" data-testid="unconfirmed">
          <strong>Unconfirmed — check your notes or source.</strong> {q.preflag.note}
        </div>
      )}
      {scenario && (
        <div className="scenario" data-testid="scenario">
          <div className="label">Scenario</div>
          <RichText text={scenario.text} />
          {scenario.figure && <Figure file={scenario.figure.file} caption={scenario.figure.caption} />}
        </div>
      )}
      <p className="stem" data-testid="stem">
        <RichText text={q.stem} />
      </p>
      {q.figure && <Figure file={q.figure.file} caption={q.figure.caption} />}
    </>
  );
}

function Figure({ file, caption }: { file: string; caption: string }) {
  // Packs carry figures embedded as data: URIs. The hosted app has no folder of
  // figure files to load from, so any other path shows a placeholder instead of a broken image.
  if (!file.startsWith('data:')) {
    return (
      <figure className="figure missing" data-testid="figure-missing">
        <div className="muted small">Figure not included in this pack.</div>
        {caption && <figcaption>{caption}</figcaption>}
      </figure>
    );
  }
  return (
    <figure className="figure">
      <img src={file} alt={caption || 'Question figure'} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** Answer options before feedback (drill) or during a mock. Pack order, never shuffled. */
export function OptionPicker({ q, keys, selected, onPick }: { q: Question; keys?: readonly string[]; selected: string | null; onPick: (key: string) => void }) {
  // `keys` narrows and re-orders the list (a mock exam's kept cross-outs and order).
  const options = keys ? keys.flatMap((k) => q.options.filter((o) => o.key === k)) : q.options;
  return (
    <div className="options" role="radiogroup" aria-label="Answer choices">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={selected === o.key}
          className={`option${selected === o.key ? ' selected' : ''}`}
          onClick={() => onPick(o.key)}
        >
          <span className="key">{o.key}</span>
          <span className="body">
            <span className="text">
              <RichText text={o.text} />
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * Options after answering. By default every option shows its explanation. With `focused` only the
 * chosen and the correct one do; the rest fade until "Why not …?" opens them.
 */
export function OptionFeedback({ q, chosen, focused = false }: { q: Question; chosen: readonly string[]; focused?: boolean }) {
  return (
    <div className="options" data-testid="feedback">
      {q.note && (
        <div className="banner warn" role="note" data-testid="question-note">
          <RichText text={q.note} />
        </div>
      )}
      {q.options.map((o) => {
        const picked = chosen.includes(o.key);
        const open = !focused || picked || o.correct;
        const cls = o.correct ? 'correct' : picked ? 'picked-wrong' : open ? 'plain' : 'plain faded';
        return (
          <div key={o.key} className={`option ${cls}`}>
            <span className="key">{o.key}</span>
            <div className="body">
              <span className="text">
                <RichText text={o.text} />
              </span>
              {picked && <span className={`tag ${o.correct ? 'ok' : 'bad'}`}>Your answer</span>}
              {o.correct && <span className="tag ok">Correct answer</span>}
              {open && (
                <p className="why">
                  <RichText text={o.explanation} />
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function KeyIdea({ q }: { q: Question }) {
  return (
    <section className="card stack" style={{ padding: '18px 20px', gap: 10 }}>
      {q.summary && (
        <>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Key idea</div>
          <p>{q.summary}</p>
        </>
      )}
      <div className="sources">
        <span className="head">Sources</span>
        {q.sources.map((s, i) => (
          <span key={i}>{isUrlSource(s) ? <SourceLink s={s} /> : sourceLabel(s)}</span>
        ))}
      </div>
    </section>
  );
}

export function FlagButton({ onClick, flagged, label = 'Flag this question' }: { onClick: () => void; flagged: boolean; label?: string }) {
  return (
    <button type="button" className="btn small" onClick={onClick} aria-label={label}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill={flagged ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M4 22V4" />
        <path d="M4 4h12l-2 4 2 4H4" />
      </svg>
      <span className="flag-text">{flagged ? 'Flagged' : 'Flag'}</span>
    </button>
  );
}
