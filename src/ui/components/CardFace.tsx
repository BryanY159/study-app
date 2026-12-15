import { Fragment } from 'react';
import { CLOZE_BLANK, isUrlSource, type CardType, type Flashcard } from '../../pack/schema';
import { parseRich } from '../../pack/richText';
import { SourceLink } from './QuestionView';
import { RichText, Segment } from './RichText';

export const CARD_TYPE_LABEL: Record<CardType, string> = { term: 'Term', concept: 'Concept', cloze: 'Fill the blank', diagram: 'Diagram' };

/** A cloze front with its blank drawn as a gap (or filled with the answer once flipped). The blank is never in code. */
function ClozeText({ text, answer }: { text: string; answer?: string }) {
  const blank = answer ? (
    <mark className="cloze-answer">
      <RichText text={answer} />
    </mark>
  ) : (
    <span className="cloze-gap" aria-label="blank">
      {'\u00a0'.repeat(10)}
    </span>
  );
  return parseRich(text).segments.map((s, i) => {
    if (s.type !== 'text' || !s.text.includes(CLOZE_BLANK)) return <Segment key={i} s={s} />;
    const [before, after] = s.text.split(CLOZE_BLANK);
    return (
      <Fragment key={i}>
        {before}
        {blank}
        {after}
      </Fragment>
    );
  });
}

/** The card image with its labels as markers; on a diagram card the asked-about label is highlighted. */
function CardImage({ card }: { card: Flashcard }) {
  if (!card.image) return null;
  return (
    <figure className="card-figure">
      <div className="card-image-wrap">
        {/* Only data: URIs pass pack validation, so this never loads anything from the network. */}
        <img src={card.image.data} alt={card.image.alt} />
        {card.image.labels.map((l) => (
          <span
            key={l.key}
            className={`card-label${l.key === card.label ? ' asked' : ''}`}
            style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%` }}
            aria-label={`Label ${l.key}`}
          >
            {l.key}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** One side of a flashcard: front (question side) or, when flipped, the answer with its source. */
export function CardFace({ card, topicName, flipped, box }: { card: Flashcard; topicName: string; flipped: boolean; box?: string }) {
  return (
    <div className="card-face stack" data-testid={flipped ? 'card-back' : 'card-front'}>
      <div className="row" style={{ gap: 8 }}>
        <span className="chip accent" data-testid="card-type">
          {CARD_TYPE_LABEL[card.type]}
        </span>
        <span className="small muted">{box ? `${topicName} · ${box}` : topicName}</span>
        {card.status === 'unconfirmed' && <span className="chip warn">Unconfirmed</span>}
      </div>
      <CardImage card={card} />
      <p className="card-front-text">{card.type === 'cloze' ? <ClozeText text={card.front} answer={flipped ? card.back : undefined} /> : <RichText text={card.front} />}</p>
      {flipped && (
        <div className="stack card-answer">
          {card.type !== 'cloze' && <span className="answer-label">Model answer</span>}
          {card.type !== 'cloze' && (
            <p className="card-back-text">
              <RichText text={card.back} />
            </p>
          )}
          {card.status === 'unconfirmed' && card.preflag && <p className="small">Unconfirmed: {card.preflag.note}</p>}
          <p className="small muted sources-inline">
            Source ↗{' '}
            {card.sources.map((s, i) => (
              <Fragment key={i}>
                {i > 0 && '; '}
                {isUrlSource(s) ? <SourceLink s={s} /> : `${s.file} · ${s.locator}`}
              </Fragment>
            ))}
          </p>
        </div>
      )}
    </div>
  );
}
