// Progress › Log: every plan day so far as a timeline (open and edit any past day's capture, not only days
// that already have one), weekly reviews between the weeks, a filter for Stuck lines, and the hours entries
// list where a wrong entry can be removed (hours are append-only: correct by removing and adding again).
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link, useRouter } from '../../app/router.tsx';
import { Badge, Button, Card, Chip, EmptyState, Icon, NoteBox, PageHeader, Tabs, TrackChip, buttonClass } from '../../ui/index.ts';
import { noteText } from '../../lib/store.ts';
import type { Track } from '../../lib/plan.ts';
import { ProgressNav, fmtDate } from './common.tsx';
import { TRACKS, TRACK_NAME, fmtHours, hoursEntries, plural, type HoursEntry, type Retro } from './model.ts';

type Filter = 'all' | 'notes' | 'stuck' | 'reviews';

export function LogScreen() {
  const hub = useHub();
  const { data, mode } = hub;
  const { search, setSearch } = useRouter();
  const tab = search.get('view') === 'hours' ? 'hours' : 'timeline';
  return (
    <div className="stack-lg prog">
      <PageHeader eyebrow="Progress" title="Log" lede={data.copy.log_intro} />
      <ProgressNav />
      {mode === 'public' ? <PublicLog /> : (
        <Tabs label="Log view" value={tab} onChange={(v) => setSearch({ view: v === 'hours' ? 'hours' : null })}
          tabs={[{ id: 'timeline', label: 'Timeline' }, { id: 'hours', label: 'Hours entries', count: hoursEntries(hub.items).length }]}>
          {(id) => (id === 'hours' ? <HoursLog /> : <Timeline />)}
        </Tabs>
      )}
    </div>
  );
}

function PublicLog() {
  const { data, actions } = useHub();
  return (
    <div className="prog-log-public">
      <Card className="stack">
        <div className="row"><Badge tone="signal">Sample</Badge><h2 className="h4">What a good day's capture looks like</h2></div>
        <pre className="prog-note-text">{data.copy.log_sample}</pre>
        <p className="muted">Fifteen minutes at the end of each day: what you learned, built, got stuck on, and what is next. Weekly reviews land here too, between the weeks.</p>
        <div><Button variant="primary" onClick={() => actions.startDemo({ onboarding: true })}>Try it free</Button></div>
      </Card>
    </div>
  );
}

function Timeline() {
  const hub = useHub();
  const { plan, items, dayIndex, status, data } = hub;
  const { search, setSearch } = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const last = status === 'before' ? 0 : Math.min(dayIndex, plan.days);
  const openParam = Number(search.get('day'));
  const [open, setOpen] = useState<number | null>(openParam >= 1 && openParam <= plan.days ? openParam : null);
  const touched = useRef(false);
  // Open today's entry once progress (and the start date) has loaded, unless a day was asked for or picked.
  useEffect(() => {
    if (!touched.current && hub.ready && !(openParam >= 1)) setOpen(last || null);
  }, [hub.ready, last]);
  const hours = useMemo(() => hoursEntries(items), [items]);
  const hoursOn = (d: number) => hours.filter((e) => e.day === d).reduce((a, e) => a + e.h, 0);
  const needle = q.trim().toLowerCase();

  const toggle = (d: number) => {
    touched.current = true;
    const next = open === d ? null : d;
    setOpen(next);
    setSearch({ day: next ? String(next) : null });
  };

  if (!last) {
    return <EmptyState icon="note" title="Nothing to log yet">Day 1 is {plan.fmtLong(1)}. Your captures land here, one line a day is enough.</EmptyState>;
  }

  const rows: ReactElement[] = [];
  let shown = 0;
  for (let d = last; d >= 1; d--) {
    const ph = plan.phaseOf(d);
    if (d === ph.end || d === last) {
      // A week's review sits above its days.
      const r = ph.number && d === ph.end ? (items[`retro:${ph.id}`] as Retro | undefined) : undefined;
      if (r && (filter === 'all' || filter === 'reviews') && (!needle || Object.values(r.answers ?? {}).join(' ').toLowerCase().includes(needle))) {
        rows.push(<RetroCard key={`r-${ph.id}`} weekId={ph.id} r={r} />);
        shown++;
      }
      if (filter === 'all' && !needle) rows.push(<li key={`h-${ph.id}-${d}`} className="prog-log-week" aria-hidden="true"><span className="eyebrow">{plan.label(ph)}</span></li>);
    }
    if (filter === 'reviews') continue;
    const text = noteText(items[`note:${d}`]);
    const stuck = text.split('\n').filter((l) => /^\s*stuck\s*:/i.test(l));
    if (filter === 'notes' && !text.trim()) continue;
    if (filter === 'stuck' && !stuck.length) continue;
    if (needle && !text.toLowerCase().includes(needle)) continue;
    shown++;
    const n = plan.tasksByDay[d].length, done = hub.dayDone(d), h = hoursOn(d);
    const isOpen = open === d;
    const first = filter === 'stuck' ? stuck.join(' · ') : text.split('\n').find((l) => l.trim()) ?? '';
    rows.push(
      <li key={d} className={`prog-log-day${isOpen ? ' is-open' : ''}${d === last && status === 'during' ? ' is-today' : ''}`}>
        <button type="button" className="prog-log-head" aria-expanded={isOpen} aria-controls={`prog-log-${d}`} onClick={() => toggle(d)}>
          <span className="prog-log-when"><span className="num">Day {d}</span><span className="subtle small">{plan.fmtLong(d)}{d === last && status === 'during' ? ' · today' : ''}</span></span>
          <span className={`prog-log-preview${first ? '' : ' subtle'}`}>{first || (plan.isRestDay(d) || plan.isRaceDay(d) ? 'Rest day' : 'No capture yet. Open to add one.')}</span>
          <span className="prog-log-meta small subtle num">{n ? `${done}/${n} blocks` : ''}{h ? ` · ${fmtHours(h)}` : ''}</span>
          <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} />
        </button>
        {isOpen && (
          <div id={`prog-log-${d}`} className="prog-log-body">
            <NoteBox value={text} label={`Capture for day ${d}`} onSave={(t) => hub.actions.setNote(d, t)} />
            <div className="row prog-log-links">
              <Link to={{ name: 'today', day: d }} className="small">Open day {d}</Link>
              <span className="subtle small">{hub.mode === 'user' ? 'Saved to your account.' : 'Saved in this browser.'}</span>
            </div>
          </div>
        )}
      </li>,
    );
  }

  const anyNotes = Object.keys(items).some((k) => k.startsWith('note:'));
  return (
    <div className="stack">
      <div className="prog-log-tools">
        <div className="row prog-chips" role="group" aria-label="Show">
          {([['all', 'All days'], ['notes', 'Captures'], ['stuck', 'Stuck'], ['reviews', 'Weekly reviews']] as const).map(([id, label]) => (
            <Chip key={id} tone="outline" plain pressed={filter === id} onClick={() => setFilter(id)}>{label}</Chip>
          ))}
        </div>
        <label className="prog-log-search">
          <span className="visually-hidden">Search captures</span>
          <Icon name="search" />
          <input className="input" type="search" placeholder="Search captures" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      {!anyNotes && filter === 'all' && !needle && (
        <Card variant="sunken" className="prog-log-sample">
          <div className="row"><Badge tone="info">Example</Badge><span className="small muted">Your captures land here. One line a day is enough.</span></div>
          <pre className="prog-note-text">{data.copy.log_sample}</pre>
        </Card>
      )}
      {shown === 0 && (filter !== 'all' || needle)
        ? <EmptyState icon="search" title="Nothing matches" action={<Button size="sm" onClick={() => { setFilter('all'); setQ(''); }}>Show everything</Button>}>
            {filter === 'stuck' ? 'No "Stuck:" lines yet. Capture one with C, then type stuck: …' : filter === 'reviews' ? 'No weekly reviews yet. They open at the end of each week.' : 'Try another word.'}
          </EmptyState>
        : <ol className="list-plain prog-log">{rows}</ol>}
    </div>
  );
}

function RetroCard({ weekId, r }: { weekId: string; r: Retro }) {
  const { data } = useHub();
  const w = data.weeks.find((x) => x.id === weekId);
  const prompts = data.reviews?.weekly ?? [];
  const answered = prompts.filter((p) => r.answers?.[p.id]?.trim());
  return (
    <li className="prog-log-retro">
      <Card className="stack-sm">
        <div className="prog-card-head">
          <h3 className="h4"><Icon name="rotate" /> Week {w?.number} review</h3>
          <span className="small subtle">{fmtDate(r.at)}{r.rating ? ` · felt ${r.rating}/5` : ''}{r.focus ? ` · next focus: ${r.focus === 'catchup' ? 'catch up' : TRACK_NAME[r.focus as Track] ?? r.focus}` : ''}</span>
        </div>
        {answered.slice(0, 2).map((p) => (
          <div key={p.id}><span className="subtle small prog-block">{p.prompt}</span><p className="prog-pre">{r.answers![p.id]}</p></div>
        ))}
        {!answered.length && <p className="subtle small">No written answers.</p>}
        <div><Link to={{ name: 'retro', week: weekId }} className={buttonClass('ghost', 'sm')}>Open review<Icon name="arrow-right" /></Link></div>
      </Card>
    </li>
  );
}

function HoursLog() {
  const hub = useHub();
  const { plan, items, today, actions } = hub;
  const entries = useMemo(() => hoursEntries(items), [items]);
  const [limit, setLimit] = useState(40);
  const [track, setTrack] = useState<Track>('build');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState(String(today));
  const [err, setErr] = useState('');

  const remove = (e: HoursEntry) => {
    const v = items[`hours:${e.id}`];
    actions.remove('hours', e.id);
    actions.toast(`Removed ${fmtHours(e.h)} ${TRACK_NAME[e.track]}`, { action: { label: 'Undo', run: () => actions.set('hours', e.id, v) } });
  };
  const add = (ev: FormEvent) => {
    ev.preventDefault();
    const raw = amount.trim().toLowerCase();
    const m = /^(\d+(?:\.\d+)?)\s*(m|min|h)?$/.exec(raw);
    const h = m ? (m[2] && m[2] !== 'h' ? Number(m[1]) / 60 : Number(m[1])) : NaN;
    const d = Number(day);
    if (!(h > 0 && h <= 16)) return setErr('Enter hours like 1.5, or minutes like 45m (up to 16 h).');
    if (!(d >= 1 && d <= plan.days)) return setErr(`Pick a plan day from 1 to ${plan.days}.`);
    setErr('');
    const id = actions.addHours(track, h, { day: d, src: 'manual' });
    setAmount('');
    actions.toast(`Logged ${fmtHours(h)} ${TRACK_NAME[track]} on day ${d}`, { tone: 'success', action: { label: 'Undo', run: () => actions.remove('hours', id) } });
  };
  const total = entries.reduce((a, e) => a + e.h, 0);

  return (
    <div className="stack">
      <form className="card card-pad-sm prog-hours-form" onSubmit={add} noValidate>
        <fieldset className="segmented">
          <legend className="label">Track</legend>
          <div className="segmented-row">
            {TRACKS.map((t) => (
              <label key={t} className="segmented-opt"><input type="radio" name="hours-track" checked={track === t} onChange={() => setTrack(t)} /><span>{TRACK_NAME[t]}</span></label>
            ))}
          </div>
        </fieldset>
        <label className="field"><span className="label">Time</span>
          <input className="input" inputMode="decimal" placeholder="1.5 or 45m" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!!err && !amount ? true : undefined} aria-describedby="prog-hours-err" /></label>
        <label className="field prog-hours-day"><span className="label">Plan day</span>
          <input className="input" type="number" min={1} max={plan.days} value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <Button type="submit" variant="primary" icon="plus">Add entry</Button>
        <p id="prog-hours-err" className="error-text" role="alert">{err}</p>
      </form>
      <p className="muted small">{plural(entries.length, 'entry', 'entries')} · {fmtHours(total)} in all. Entries are never edited in place: remove a wrong one and add it again.</p>
      {!entries.length ? (
        <EmptyState icon="clock" title="No hours yet">Finish a focus session on Today, or press C and type 45m build.</EmptyState>
      ) : (
        <>
          <ul className="list-plain prog-hours">
            {entries.slice(0, limit).map((e) => (
              <li key={e.id}>
                <span className="num prog-hours-day-c">Day {e.day || '?'}</span>
                <span className="subtle small">{e.day ? plan.fmtLong(e.day) : ''}{e.at ? ` · ${fmtDate(e.at, { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
                <TrackChip track={e.track} />
                <span className="num prog-hours-h">{fmtHours(e.h)}</span>
                <span className="subtle small">{e.src === 'focus' || e.src === 'timer' ? 'Focus' : e.src === 'palette' || e.src === 'capture' ? 'Capture' : 'Manual'}</span>
                <Button variant="ghost" size="sm" icon="trash" label={`Remove ${fmtHours(e.h)} ${TRACK_NAME[e.track]} on day ${e.day}`} onClick={() => remove(e)} />
              </li>
            ))}
          </ul>
          {entries.length > limit && <Button size="sm" onClick={() => setLimit(limit + 40)}>Show more</Button>}
        </>
      )}
    </div>
  );
}
