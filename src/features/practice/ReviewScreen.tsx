// Review: the FSRS queue (research/05 §1.4). States idle → front → back → … → done, plus "all caught up".
// Keys: Enter start · Space/Enter reveal · 1–4 grade (Space = Good on the back) · U undo · Esc leave.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link, useRouter } from '../../app/router.tsx';
import { review, type CardState, type Grade } from '../../lib/srs.ts';
import { Button, buttonClass, Chip, Icon, Kbd, PageHeader } from '../../ui/index.ts';
import { CardView } from './CardView.tsx';
import { copyText } from './content.ts';
import { aheadQueue, FILTER_LABEL, filterDeck, moreNew, previewLabels, summarize, type DeckCard, type DeckFilter } from './deck.ts';
import { fmtKey, LiveRegion, newPerDay, PracticeNav, useDeck, useScopedKeys } from './shared.tsx';

const GRADES: { g: Grade; label: string; cls: string }[] = [
  { g: 1, label: 'Again', cls: 'again' }, { g: 2, label: 'Hard', cls: 'hard' },
  { g: 3, label: 'Good', cls: 'good' }, { g: 4, label: 'Easy', cls: 'easy' },
];
const FILTERS: DeckFilter[] = ['all', 'q', 'c', 's', 'x'];
const SECONDS_PER_CARD = 20;

type Graded = { id: string; g: Grade; prevRow: unknown; appended: boolean };
type Session = { queue: string[]; pos: number; phase: 'front' | 'back'; graded: Graded[]; reshow: Record<string, number>; label: string };

export function ReviewScreen() {
  const hub = useHub();
  return (
    <div className="stack-lg pr-page">
      <PracticeNav />
      <PageHeader eyebrow="Practice · Spaced repetition" title="Review" lede={copyText(hub.data, 'review_intro')} />
      {hub.mode === 'public' ? <PublicPreview /> : !hub.ready ? <p className="muted" aria-busy="true">Loading your deck…</p> : <ReviewWorkspace />}
    </div>
  );
}

function ReviewWorkspace() {
  const hub = useHub();
  const { search, setSearch } = useRouter();
  const { deck, today } = useDeck();
  const filter = (FILTERS.includes(search.get('deck') as DeckFilter) ? search.get('deck') : 'all') as DeckFilter;
  const view = useMemo(() => filterDeck(deck, filter), [deck, filter]);
  const sum = useMemo(() => summarize(view, today, newPerDay(hub)), [view, today]);
  const byId = useMemo(() => new Map(deck.map((c) => [c.id, c])), [deck]);
  const [session, setSession] = useState<Session | null>(null);
  const [done, setDone] = useState<Graded[] | null>(null);
  const scope = useRef<HTMLDivElement>(null);
  const autostarted = useRef(false);

  const start = (ids: string[], label: string) => {
    if (!ids.length) return;
    setDone(null);
    setSession({ queue: ids, pos: 0, phase: 'front', graded: [], reshow: {}, label });
  };
  useEffect(() => {
    if (autostarted.current || search.get('start') === null || !sum.queue.length) return;
    autostarted.current = true;
    setSearch({ start: null });
    start(sum.queue, 'Today');
  }, [search, sum.queue.length]);

  const leave = () => {
    if (session && session.graded.length) setDone(session.graded);
    setSession(null);
  };

  // Idle keys (Enter starts). Session keys are handled inside <SessionView>.
  useScopedKeys(scope, (e) => {
    if (session) return false;
    if (e.key === 'Enter' && !done && sum.queue.length && (e.target as HTMLElement).tagName !== 'BUTTON' && (e.target as HTMLElement).tagName !== 'A') { start(sum.queue, 'Today'); return true; }
    return false;
  });

  if (session) {
    return (
      <div ref={scope} className="pr-review">
        <SessionView key={session.label} session={session} setSession={setSession} byId={byId} today={today}
          onFinish={(g) => { setDone(g); setSession(null); }} onLeave={leave} />
      </div>
    );
  }

  const tomorrowDue = deck.filter((c) => c.state && c.state.due <= addDay(today)).length;
  const againIds = done ? [...new Set(done.filter((x) => x.g === 1).map((x) => x.id))].filter((id) => byId.get(id)) : [];
  const unlockedTotal = view.filter((c) => c.unlocked || c.state).length;
  const minutes = Math.max(1, Math.round((sum.queue.length * SECONDS_PER_CARD) / 60));

  return (
    <div ref={scope} className="stack-lg">
      {done && <DoneSummary graded={done} byId={byId} tomorrowDue={tomorrowDue} again={againIds}
        onAgain={() => start(againIds, 'Again')} onClose={() => setDone(null)} queueLeft={sum.queue.length} onContinue={() => start(sum.queue, 'Today')} />}

      <section className="pr-idle card" aria-labelledby="pr-idle-title">
        <div className="pr-idle-main">
          <p className="eyebrow" id="pr-idle-title">Today’s queue · {FILTER_LABEL[filter]}</p>
          {sum.queue.length ? (
            <>
              <p className="pr-idle-big">
                <span className="num pr-idle-n">{sum.due.length}</span><span className="pr-idle-unit">due</span>
                <span className="num pr-idle-n pr-idle-n-2">{sum.fresh.length}</span><span className="pr-idle-unit">new</span>
              </p>
              <p className="muted">About {minutes} min. {sum.waiting > 0 && `${sum.waiting} more new cards unlock over the next days (${newPerDay(hub)} a day).`}</p>
              <div className="row">
                <Button variant="signal" size="lg" icon="play" onClick={() => start(sum.queue, 'Today')} aria-keyshortcuts="Enter">Start review</Button>
                <span className="subtle pr-key-hint"><Kbd>Enter</Kbd> to start</span>
              </div>
            </>
          ) : (
            <CaughtUp next={sum.next} reviewedToday={sum.reviewedToday}
              onMore={sum.waiting > 0 ? () => start(moreNew(view), 'More') : undefined}
              onAhead={aheadQueue(view, today).length ? () => start(aheadQueue(view, today), 'Ahead') : undefined}
              empty={unlockedTotal === 0} filter={filter} />
          )}
        </div>
        <div className="pr-idle-side">
          <MasteryBar m={sum.mastery} />
          <dl className="pr-stats">
            <div><dt>Reviewed today</dt><dd className="num">{sum.reviewedToday}</dd></div>
            <div><dt>In your deck</dt><dd className="num">{unlockedTotal}</dd></div>
            <div><dt>Unlock later</dt><dd className="num">{sum.locked}</dd></div>
          </dl>
        </div>
      </section>

      <div className="pr-filter row" role="group" aria-label="Deck">
        <span className="subtle">Deck</span>
        {FILTERS.map((f) => {
          const n = f === 'all' ? deck.length : deck.filter((c) => c.kind === f).length;
          if (f === 'x' && !n) return null;
          return <Chip key={f} tone="outline" plain pressed={filter === f} onClick={() => setSearch({ deck: f === 'all' ? null : f })}>{FILTER_LABEL[f]} <span className="num subtle">{n}</span></Chip>;
        })}
      </div>

      <DeckList deck={view} today={today} />
      <KeyLegend />
    </div>
  );
}

const addDay = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10); };

function SessionView({ session, setSession, byId, today, onFinish, onLeave }: {
  session: Session; setSession: (s: Session | null) => void; byId: Map<string, DeckCard>; today: string;
  onFinish: (g: Graded[]) => void; onLeave: () => void;
}) {
  const hub = useHub();
  const { queue, pos, phase } = session;
  const card = byId.get(queue[pos]);
  const reveal = useRef<HTMLButtonElement>(null);
  const good = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState<{ g: Grade; n: number } | null>(null);

  // Skip cards that disappeared (story cleared, content removed).
  useEffect(() => {
    if (!card) {
      if (pos + 1 < queue.length) setSession({ ...session, pos: pos + 1, phase: 'front' });
      else onFinish(session.graded);
    }
  }, [card]);
  // Focus follows the step: Reveal on the front, Good on the back.
  useEffect(() => { (phase === 'front' ? reveal : good).current?.focus({ preventScroll: true }); }, [phase, pos]);

  const labels = useMemo(() => (card ? previewLabels(card.state, today) : []), [card, today]);

  const flip = () => setSession({ ...session, phase: 'back' });
  const grade = (g: Grade) => {
    if (!card) return;
    const prevRow = hub.items[`card:${card.id}`];
    const next: CardState = review(card.state, g, today, new Date().toISOString());
    hub.actions.set('card', card.id, next);
    const shown = session.reshow[card.id] ?? 0;
    const appended = g === 1 && shown < 2;
    const q2 = appended ? [...queue, card.id] : queue;
    const graded = [...session.graded, { id: card.id, g, prevRow, appended }];
    setFlash({ g, n: graded.length });
    if (pos + 1 >= q2.length) { onFinish(graded); return; }
    setSession({ ...session, queue: q2, pos: pos + 1, phase: 'front', graded, reshow: appended ? { ...session.reshow, [card.id]: shown + 1 } : session.reshow });
  };
  const undo = () => {
    const last = session.graded.at(-1);
    if (!last) return;
    if (last.prevRow === undefined) hub.actions.remove('card', last.id);
    else hub.actions.set('card', last.id, last.prevRow);
    let q2 = queue;
    if (last.appended) { const i = queue.lastIndexOf(last.id); q2 = [...queue.slice(0, i), ...queue.slice(i + 1)]; }
    const reshow = last.appended ? { ...session.reshow, [last.id]: (session.reshow[last.id] ?? 1) - 1 } : session.reshow;
    setFlash(null);
    setSession({ ...session, queue: q2, pos: pos - 1, phase: 'back', graded: session.graded.slice(0, -1), reshow });
    hub.actions.toast('Last grade undone', { duration: 2500 });
  };

  useScopedKeys(root, (e) => {
    const k = e.key.toLowerCase();
    if (k === 'escape') { onLeave(); return true; }
    if (k === 'u') { undo(); return true; }
    if (phase === 'front' && (e.key === ' ' || e.key === 'Enter')) { flip(); return true; }
    if (phase === 'back') {
      if (['1', '2', '3', '4'].includes(e.key)) { grade(Number(e.key) as Grade); return true; }
      if (e.key === ' ' || e.key === 'Enter') { grade(3); return true; }
    }
    return false;
  });

  if (!card) return null;
  const total = queue.length;
  const live = phase === 'front' ? `Card ${pos + 1} of ${total}. ${card.front}` : 'Answer shown. Grade it: 1 Again, 2 Hard, 3 Good, 4 Easy.';

  return (
    <div ref={root} className="pr-session" role="region" aria-label="Review session">
      <LiveRegion text={live} />
      <div className="pr-session-top">
        <span className="num pr-count" aria-hidden="true">{Math.min(pos + 1, total)}<span className="subtle"> / {total}</span></span>
        <ol className="pr-cells" aria-label={`${session.graded.length} of ${total} graded`}>
          {queue.map((id, i) => {
            const g = i < pos ? session.graded[i]?.g : undefined;
            return <li key={i} className={`pr-cell ${g ? `is-${GRADES[g - 1].cls}` : ''} ${i === pos ? 'is-now' : ''}`} aria-hidden="true" />;
          })}
        </ol>
        <div className="row pr-session-tools">
          <Button variant="ghost" size="sm" icon="undo" onClick={undo} disabled={!session.graded.length} aria-keyshortcuts="U">Undo</Button>
          <Button variant="ghost" size="sm" icon="x" onClick={onLeave} aria-keyshortcuts="Escape">End</Button>
        </div>
      </div>

      <div className={`pr-stage ${flash ? `pr-flash-${GRADES[flash.g - 1].cls}` : ''}`} key={flash?.n ?? 0}>
        <div className="pr-card-enter" key={`${card.id}-${pos}`}>
          <CardView card={card} data={hub.data} today={today} revealed={phase === 'back'} headingId="pr-front" />
        </div>
      </div>

      <div className="pr-actions">
        {phase === 'front' ? (
          <button ref={reveal} type="button" className={buttonClass('signal', 'lg', false, 'pr-reveal')} onClick={flip} aria-keyshortcuts="Space Enter">
            Reveal answer <Kbd>Space</Kbd>
          </button>
        ) : (
          <div className="pr-grades" role="group" aria-label="How well did you recall it?">
            {GRADES.map(({ g, label, cls }) => (
              <button key={g} ref={g === 3 ? good : undefined} type="button" className={`pr-grade pr-grade-${cls}`} onClick={() => grade(g)}
                aria-keyshortcuts={g === 3 ? '3 Space' : String(g)} aria-label={`${label}, next review ${labels[g - 1] === 'now' ? 'again this session' : `in ${labels[g - 1]}`}`}>
                <span className="pr-grade-top"><kbd>{g}</kbd><span className="pr-grade-name">{label}</span></span>
                <span className="pr-grade-ivl num">{labels[g - 1]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DoneSummary({ graded, byId, tomorrowDue, again, onAgain, onClose, queueLeft, onContinue }: {
  graded: Graded[]; byId: Map<string, DeckCard>; tomorrowDue: number; again: string[];
  onAgain: () => void; onClose: () => void; queueLeft: number; onContinue: () => void;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const n = graded.length;
  const recalled = graded.filter((x) => x.g >= 2).length;
  const rate = n ? recalled / n : 0;
  const counts = GRADES.map(({ g }) => graded.filter((x) => x.g === g).length);
  const weeks = [...new Set(again.map((id) => byId.get(id)?.week).filter(Boolean))] as string[];
  return (
    <section className="pr-done card" aria-labelledby="pr-done-title">
      <div className="pr-done-head">
        <div className="stack-sm">
          <p className="eyebrow">Session complete</p>
          <h2 id="pr-done-title" ref={ref} tabIndex={-1} className="pr-done-title">{n} review{n === 1 ? '' : 's'} · {Math.round(rate * 100)}% recalled</h2>
          <p className="muted">{new Set(graded.map((x) => x.id)).size} cards. {tomorrowDue ? `${tomorrowDue} card${tomorrowDue === 1 ? '' : 's'} due by tomorrow.` : 'Nothing due tomorrow.'} Reviews count toward your streak.</p>
        </div>
        <Button variant="ghost" size="sm" icon="x" label="Close summary" onClick={onClose} />
      </div>
      <ol className="pr-done-cells" aria-label="Grades in order">
        {graded.map((x, i) => <li key={i} className={`pr-cell is-${GRADES[x.g - 1].cls}`}><span className="visually-hidden">{GRADES[x.g - 1].label}</span></li>)}
      </ol>
      <dl className="pr-done-dist">
        {GRADES.map(({ label, cls }, i) => <div key={cls} className={`pr-dist-${cls}`}><dt>{label}</dt><dd className="num">{counts[i]}</dd></div>)}
      </dl>
      {again.length > 0 && (
        <div className="stack-sm">
          <p className="h4">Weakest this session</p>
          <ul className="list-plain pr-weak">
            {again.slice(0, 4).map((id) => <li key={id}>{byId.get(id)?.front}</li>)}
          </ul>
          {weeks.length > 0 && <p className="subtle">Brush up: {weeks.map((w, i) => <span key={w}>{i > 0 && ' · '}<Link to={{ name: 'week', week: w }}>{w.toUpperCase()} resources</Link></span>)}</p>}
        </div>
      )}
      <div className="row">
        {queueLeft > 0 && <Button variant="primary" icon="play" onClick={onContinue}>Continue ({queueLeft} left)</Button>}
        {again.length > 0 && <Button icon="rotate" onClick={onAgain}>Review again ({again.length} Again’d)</Button>}
        <Link to={{ name: 'practice' }} className="btn btn-ghost">Back to Practice</Link>
      </div>
    </section>
  );
}

function CaughtUp({ next, reviewedToday, onMore, onAhead, empty, filter }: {
  next?: { date: string; count: number }; reviewedToday: number; onMore?: () => void; onAhead?: () => void; empty: boolean; filter: DeckFilter;
}) {
  if (empty) {
    return (
      <div className="stack-sm">
        <p className="pr-idle-title">{filter === 's' ? 'No stories to drill yet' : 'No cards unlocked yet'}</p>
        <p className="muted">{filter === 's' ? 'Write a STAR story and it joins the deck.' : 'Cards unlock in the week their topic is taught.'}</p>
        {filter === 's' && <div><Link to={{ name: 'stories' }} className="btn btn-primary">Write a story</Link></div>}
      </div>
    );
  }
  return (
    <div className="stack-sm">
      <p className="pr-idle-title"><Icon name="check-circle" size={22} /> All caught up</p>
      <p className="muted">
        {reviewedToday ? `${reviewedToday} reviewed today. ` : ''}
        {next ? <>Next review <strong>{fmtKey(next.date)}</strong> · {next.count} card{next.count === 1 ? '' : 's'}.</> : 'Nothing scheduled yet.'}
      </p>
      {(onMore || onAhead) && (
        <div className="row">
          {onMore && <Button variant="primary" icon="plus" onClick={onMore}>Learn 5 more new</Button>}
          {onAhead && <Button icon="rotate" onClick={onAhead}>Practise anyway</Button>}
        </div>
      )}
    </div>
  );
}

function MasteryBar({ m }: { m: { new: number; learning: number; mastered: number; overdue: number } }) {
  const total = m.new + m.learning + m.mastered + m.overdue || 1;
  const segs = [['mastered', 'Mastered'], ['learning', 'Learning'], ['overdue', 'Overdue'], ['new', 'New']] as const;
  return (
    <div className="stack-sm">
      <div className="pr-mastery" role="img" aria-label={segs.map(([k, l]) => `${l} ${m[k]}`).join(', ')}>
        {segs.map(([k]) => m[k] > 0 && <span key={k} className={`pr-m-${k}`} style={{ flexGrow: m[k] / total }} />)}
      </div>
      <ul className="pr-legend list-plain">
        {segs.map(([k, l]) => <li key={k}><span className={`pr-swatch pr-m-${k}`} aria-hidden="true" />{l} <span className="num">{m[k]}</span></li>)}
      </ul>
    </div>
  );
}

function DeckList({ deck, today }: { deck: DeckCard[]; today: string }) {
  const [open, setOpen] = useState(false);
  const shown = deck.filter((c) => c.unlocked || c.state).sort((a, b) => (a.state?.due ?? '9').localeCompare(b.state?.due ?? '9') || a.order - b.order);
  if (!shown.length) return null;
  return (
    <details className="pr-decklist" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary><Icon name="chevron-right" size={16} /><span className="h4">Cards in this deck</span> <span className="num subtle">{shown.length}</span></summary>
      <ul className="list-plain">
        {shown.slice(0, 200).map((c) => (
          <li key={c.id} className="pr-deckrow">
            <span className="pr-kind-cell" data-track={c.kind === 'c' ? 'learn' : c.kind === 'x' ? 'build' : 'interview'} aria-hidden="true" />
            <span className="pr-deckrow-front">{c.front}</span>
            <span className="subtle num">{c.week ? c.week.toUpperCase() : ''}</span>
            <span className="num pr-deckrow-due">{!c.state ? 'new' : c.state.due <= today ? 'due' : fmtKey(c.state.due)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function KeyLegend() {
  return (
    <p className="pr-keys subtle hide-sm">
      <span><Kbd>Space</Kbd> reveal</span><span><Kbd>1</Kbd>–<Kbd>4</Kbd> grade</span><span><Kbd>U</Kbd> undo</span><span><Kbd>Esc</Kbd> end session</span>
    </p>
  );
}

/** Public visitors: deck preview and one sample card to flip. Grading asks "Track this?" through the hub. */
function PublicPreview() {
  const hub = useHub();
  const { deck, today } = useDeck();
  const sample = deck.find((c) => c.kind === 'q')!;
  const [revealed, setRevealed] = useState(false);
  const scope = useRef<HTMLDivElement>(null);
  const labels = previewLabels(undefined, today);
  const kinds = { q: deck.filter((c) => c.kind === 'q').length, c: deck.filter((c) => c.kind === 'c').length };
  const grade = (g: Grade) => hub.actions.set('card', sample.id, review(undefined, g, today, new Date().toISOString()));
  useScopedKeys(scope, (e) => {
    if (!revealed && (e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).tagName !== 'BUTTON') { setRevealed(true); return true; }
    return false;
  });
  return (
    <div className="pr-public" ref={scope}>
      <div className="stack">
        <p className="eyebrow">The deck</p>
        <p className="pr-idle-big"><span className="num pr-idle-n">{kinds.q}</span><span className="pr-idle-unit">interview questions</span></p>
        <p className="pr-idle-big"><span className="num pr-idle-n pr-idle-n-2">{kinds.c}</span><span className="pr-idle-unit">concepts</span></p>
        <p className="muted">plus your own STAR stories and every self-check question you miss. New cards unlock in the week their topic is taught, five a day, scheduled with FSRS.</p>
        <p className="muted">Try the card. Grading it starts tracking (no account needed).</p>
      </div>
      <div className="stack">
        <CardView card={sample} data={hub.data} today={today} revealed={revealed} position="Sample" headingId="pr-front" />
        {!revealed ? (
          <Button variant="signal" size="lg" className="pr-reveal" onClick={() => setRevealed(true)}>Reveal answer <Kbd>Space</Kbd></Button>
        ) : (
          <div className="pr-grades" role="group" aria-label="How well did you recall it?">
            {GRADES.map(({ g, label, cls }) => (
              <button key={g} type="button" className={`pr-grade pr-grade-${cls}`} onClick={() => grade(g)}>
                <span className="pr-grade-top"><kbd>{g}</kbd><span className="pr-grade-name">{label}</span></span>
                <span className="pr-grade-ivl num">{labels[g - 1]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
