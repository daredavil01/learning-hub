// One review card: front (prompt) and, once revealed, the back. Used by the review session and the
// public preview. Flip is an opacity/translate cross-fade (no 3D), disabled under reduced motion.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../ui/index.ts';
import type { Roadmap } from '../../lib/roadmap.ts';
import { daysBetween } from '../../lib/srs.ts';
import { KIND_LABEL, type DeckCard } from './deck.ts';
import { weekShort } from './shared.tsx';

const KIND_TRACK = { q: 'interview', c: 'learn', s: 'interview', x: 'build' } as const;

export function lastSeen(card: DeckCard, today: string): string {
  if (!card.state) return 'New card';
  if (card.legacy) return 'Rated in v0';
  const d = daysBetween(card.state.last, today);
  return d <= 0 ? 'Seen today' : d === 1 ? 'Seen yesterday' : `Seen ${d} days ago`;
}

export function CardView({ card, data, today, revealed, position, footer, headingId }: {
  card: DeckCard; data: Roadmap; today: string; revealed: boolean;
  /** "2 of 12" */
  position?: string;
  footer?: ReactNode;
  headingId?: string;
}) {
  const wk = weekShort(data, card.week);
  return (
    <article className={`pr-card ${revealed ? 'is-revealed' : ''}`} data-track={KIND_TRACK[card.kind]} aria-labelledby={headingId}>
      <div className="pr-card-meta">
        <span className="pr-kind"><span className="pr-kind-cell" aria-hidden="true" />{KIND_LABEL[card.kind]}{wk && <> · {wk}</>}</span>
        <span className="pr-card-seen">{position && <span className="num">{position}</span>}{position && ' · '}{lastSeen(card, today)}</span>
      </div>
      <h2 className="pr-front" id={headingId}>{card.front}</h2>
      {!revealed && card.hint && <p className="pr-hint">{card.hint}</p>}
      {(card.kind === 'q' || card.kind === 's') && !revealed && <TalkTimer key={card.id} />}
      {revealed && (
        <div className="pr-back">
          <p className="pr-back-label eyebrow">{card.kind === 's' ? 'Your story' : card.kind === 'c' ? 'Definition' : 'Outline'}</p>
          <Back card={card} />
        </div>
      )}
      {footer}
    </article>
  );
}

function Back({ card }: { card: DeckCard }) {
  const b = card.back;
  switch (b.type) {
    case 'points':
      return <ul className="pr-points">{b.points.map((p) => <li key={p}>{p}</li>)}</ul>;
    case 'concept':
      return (
        <div className="stack-sm">
          {b.definition ? <p className="pr-def">{b.term && <strong>{b.term}. </strong>}{b.definition}</p> : <p className="pr-def muted">No glossary entry yet. Say it, then check the week's resources.</p>}
          {b.related.length > 0 && (
            <ul className="pr-related" aria-label="Connected concepts">
              {b.related.map((r) => <li key={r.label + r.relation}><span className="pr-rel">{r.relation}</span> {r.label}</li>)}
            </ul>
          )}
        </div>
      );
    case 'story':
      return (
        <dl className="pr-star">
          {(['s', 't', 'a', 'r'] as const).map((k) => (
            <div key={k} className="pr-star-row">
              <dt>{({ s: 'Situation', t: 'Task', a: 'Action', r: 'Result' })[k]}</dt>
              <dd>{b.story[k]?.trim() || <span className="subtle">Not written yet</span>}</dd>
            </div>
          ))}
        </dl>
      );
    case 'choice':
      return (
        <div className="stack-sm">
          <p className="pr-def"><Icon name="check" size={16} /> <strong>{b.options[b.answer]}</strong></p>
          <p className="muted">{b.explain}</p>
        </div>
      );
    case 'recall':
      return <p className="pr-def">{b.answer}</p>;
  }
}

/** Optional 60-second "answer out loud" timer. */
function TalkTimer() {
  const [left, setLeft] = useState<number | null>(null);
  const t = useRef<number>(0);
  useEffect(() => () => clearInterval(t.current), []);
  const start = () => {
    clearInterval(t.current);
    setLeft(60);
    t.current = window.setInterval(() => setLeft((s) => {
      if (s === null || s <= 1) { clearInterval(t.current); return 0; }
      return s - 1;
    }), 1000);
  };
  if (left === null) return <button type="button" className="pr-timer link-btn" onClick={start}><Icon name="timer" size={16} />60 s talk timer</button>;
  return (
    <p className="pr-timer" role="timer" aria-live={left === 0 ? 'polite' : 'off'}>
      <Icon name="timer" size={16} />
      <span className="num">{left === 0 ? 'Time. Reveal and compare.' : `0:${String(left).padStart(2, '0')}`}</span>
      <span className="pr-timer-bar" aria-hidden="true"><span style={{ width: `${(left / 60) * 100}%` }} /></span>
    </p>
  );
}
