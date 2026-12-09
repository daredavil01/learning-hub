// Shared pieces of the Plan screens: sub-navigation, track mix bar, day tiles, checkpoint flags, resource rows.
import type { ReactNode } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link, SubNav } from '../../app/router.tsx';
import type { Track } from '../../lib/plan.ts';
import { stamp } from '../../lib/store.ts';
import type { Checkpoint, Resource, Week } from '../../lib/roadmap.ts';
import { Badge, Checkbox, Icon, TRACK_LABEL } from '../../ui/index.ts';
import { dayStatus, flagLabel, flagState, hours, PRIORITY_LABEL, readingSet, resourceType, TRACKS, weekName, type FlagState } from './model.ts';

export function PlanNav() {
  return (
    <SubNav label="Plan" items={[
      { to: { name: 'plan' }, label: 'Path', match: ['week'] },
      { to: { name: 'projects' }, label: 'Projects', match: ['project'] },
      { to: { name: 'library' }, label: 'Library' },
      { to: { name: 'concepts' }, label: 'Concepts' },
    ]} />
  );
}

/** Stacked bar of planned minutes per track, with a text legend (never colour alone). */
export function TrackMix({ minutes, compact }: { minutes: Record<Track, number>; compact?: boolean }) {
  const total = TRACKS.reduce((a, t) => a + minutes[t], 0);
  if (!total) return null;
  const summary = TRACKS.map((t) => `${TRACK_LABEL[t]} ${hours(minutes[t])}`).join(', ');
  return (
    <div className={`plan-mix ${compact ? 'plan-mix-compact' : ''}`}>
      <div className="plan-mix-bar" role="img" aria-label={`Planned time: ${summary}`}>
        {TRACKS.map((t) => minutes[t] > 0 && <span key={t} data-track={t} style={{ flexGrow: minutes[t] }} />)}
      </div>
      <ul className="plan-mix-legend list-plain" aria-hidden="true">
        {TRACKS.map((t) => (
          <li key={t} data-track={t}><span className="plan-dot" />{compact ? TRACK_LABEL[t].charAt(0) : TRACK_LABEL[t]} <span className="num">{hours(minutes[t])}</span></li>
        ))}
      </ul>
    </div>
  );
}

const DAY_TEXT: Record<string, string> = { rest: 'Rest', race: 'Race' };

/** One tile per day of a week; each opens Today for that day. */
export function DaysRow({ week, size = 'md' }: { week: Week; size?: 'sm' | 'md' }) {
  const hub = useHub();
  const { plan } = hub;
  const days = Array.from({ length: week.end - week.start + 1 }, (_, i) => week.start + i);
  return (
    <ol className={`plan-days plan-days-${size} list-plain`} aria-label={`Days of ${weekName(week)}`}>
      {days.map((d) => {
        const s = dayStatus(hub, d);
        const n = plan.tasksByDay[d]?.length ?? 0;
        const k = hub.dayDone(d);
        const state = s === 'done' ? 'all done' : s === 'partial' ? `${k} of ${n} done` : s === 'today' ? 'today' : DAY_TEXT[s] ?? `${n} blocks`;
        return (
          <li key={d}>
            <Link to={{ name: 'today', day: d }} className="plan-day" data-status={s}
              aria-current={s === 'today' ? 'date' : undefined}>
              <span className="visually-hidden">Day {d}, {plan.fmtLong(d)}: {state}</span>
              <span className="plan-day-dow" aria-hidden="true">{plan.fmtLong(d).split(',')[0]}</span>
              <span className="plan-day-n num" aria-hidden="true">{d}</span>
              {size === 'md' && (
                <span className="plan-day-meta" aria-hidden="true">
                  {s === 'today' ? 'Today' : DAY_TEXT[s] ?? (s === 'done' || s === 'partial' ? `${k}/${n}` : plan.fmtD(d))}
                </span>
              )}
              {(s === 'done' || s === 'partial') && <span className="plan-day-fill" style={{ height: `${(k / n) * 100}%` }} aria-hidden="true" />}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

const FLAG_TONE: Record<FlagState, 'success' | 'signal' | 'warn' | 'info' | undefined> = {
  done: 'success', today: 'info', soon: 'info', attention: 'warn', upcoming: undefined, plan: undefined,
};

/** A checkpoint flag on the path or a week page. Tickable in a workspace. */
export function CheckpointFlag({ c, compact }: { c: Checkpoint; compact?: boolean }) {
  const hub = useHub();
  const s = flagState(hub, c);
  const done = s === 'done';
  return (
    <div className={`plan-flag ${compact ? 'plan-flag-compact' : ''}`} data-state={s}>
      <span className="plan-flag-icon" aria-hidden="true"><Icon name={done ? 'check' : 'flag'} size={14} /></span>
      <div className="plan-flag-body">
        <span className="plan-flag-day num">Day {c.day} · {hub.plan.fmtLong(c.day)}</span>
        <span className="plan-flag-title">{c.title}</span>
      </div>
      {s !== 'plan' && <Badge tone={FLAG_TONE[s]}>{flagLabel(hub, c, s)}</Badge>}
      <Checkbox checked={done} onChange={() => hub.actions.toggle('checkpoint', c.id)} label={`Mark checkpoint "${c.title}" done`} hideLabel className="plan-flag-check" />
    </div>
  );
}

export function PriorityBadge({ p }: { p: Resource['priority'] }) {
  return <span className={`plan-prio plan-prio-${p}`}>{PRIORITY_LABEL[p]}</span>;
}

export function ResourceTitle({ r, className = '' }: { r: Resource; className?: string }) {
  return r.url
    ? <a href={r.url} target="_blank" rel="noopener" className={`plan-res-title ${className}`}>{r.title}<Icon name="arrow-up-right" size={14} /></a>
    : <span className={`plan-res-title ${className}`}>{r.title}</span>;
}

/** Resource row: done tick, title (external link), why, meta. `showWeek` for the library. */
export function ResourceItem({ r, showWeek, showWhy = true, actions }: { r: Resource; showWeek?: string; showWhy?: boolean; actions?: ReactNode }) {
  const hub = useHub();
  const done = hub.isOn('resource', r.id);
  const reading = !done && readingSet(hub).has(r.id);
  return (
    <li className="plan-res" data-done={done || undefined}>
      <Checkbox checked={done} onChange={() => hub.actions.toggle('resource', r.id)} label={`Mark "${r.title}" done`} hideLabel track="learn" />
      <div className="plan-res-main">
        <ResourceTitle r={r} />
        {showWhy && <p className="plan-res-why">{r.why}</p>}
        <p className="plan-res-meta">
          <PriorityBadge p={r.priority} />
          {showWeek && <span className="num">{showWeek}</span>}
          <span>{resourceType(r)}</span>
          <span className="num">{r.time}</span>
          <span>{r.cost}</span>
          {r.license === 'link-only' && <span className="plan-linkonly" title="Non-commercial licence: we link to it and never copy its content">Link only</span>}
          {reading && <Badge tone="info">Reading</Badge>}
        </p>
      </div>
      {actions}
    </li>
  );
}

/** Toggle "reading": `resource:{id}` → `{ at, reading: true }`; ticking done replaces it with `{ at }`. */
export function useReading() {
  const hub = useHub();
  const set = readingSet(hub);
  return {
    has: (id: string) => set.has(id),
    toggle: (id: string) => (set.has(id) ? hub.actions.remove('resource', id) : hub.actions.set('resource', id, stamp({ reading: true }))),
  };
}

export function Section({ title, id, aside, children, className = '' }: { title: ReactNode; id?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`plan-section ${className}`} aria-labelledby={id}>
      <div className="plan-section-head">
        <h2 className="h4" id={id}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function NotFoundState({ what, back }: { what: string; back: ReactNode }) {
  return (
    <div className="empty bg-grid">
      <span className="empty-icon"><Icon name="plan" size={22} /></span>
      <p className="empty-title">{what}</p>
      <div className="empty-body">It may have been renamed, or the link has a typo.</div>
      <div className="empty-action">{back}</div>
    </div>
  );
}
