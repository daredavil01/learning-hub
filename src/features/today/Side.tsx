// Today's side column: review queue, current project, this week, and the viewed day's hours
// (each entry deletable with Undo, plus quick +15m/+30m/+1h per track logged to the viewed day).
import { useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Button, Icon, ProgressBar, TRACK_LABEL } from '../../ui/index.ts';
import type { Track } from '../../lib/plan.ts';
import { useDeck } from '../practice/index.ts';
import { fmtHours, plural, TRACKS, type TodayModel } from './model.ts';

export function ReviewCard({ m, day }: { m: TodayModel; day: number }) {
  const { plan, isOn } = useHub();
  const weekend = plan.dowOf(day) >= 5;
  const phase = plan.phaseOf(day);
  const retroDue = weekend && !!phase.number && !isOn('retro', phase.id);
  // Same count as Practice: due cards plus today's unlocked new ones.
  const due = useDeck().summary.queue.length;
  return (
    <section className="today-side-card" aria-labelledby="rev-h">
      <h2 id="rev-h" className="today-label">Review</h2>
      {due > 0 ? (
        <div className="today-side-row">
          <p><span className="today-big num">{due}</span> {due === 1 ? 'card' : 'cards'} to review</p>
          <Link className="btn btn-primary btn-sm" to="/practice/review?start=1">Start review</Link>
        </div>
      ) : (
        <div className="today-side-row">
          <p className="muted">No cards due. New ones unlock with each week's topics.</p>
          <Link className="link-btn" to={{ name: 'review' }}>Practice</Link>
        </div>
      )}
      {retroDue && (
        <Link className="today-retro" to={{ name: 'retro', week: phase.id }}>
          <Icon name="calendar" size={16} />Week {phase.number} review<span className="muted"> · 10 min</span><Icon name="arrow-right" size={14} />
        </Link>
      )}
    </section>
  );
}

export function ProjectCard({ day }: { day: number }) {
  const { plan, data, isOn } = useHub();
  const phase = plan.phaseOf(day);
  const p = phase.project ? data.projects.find((x) => x.id === phase.project) : undefined;
  if (!p) return null;
  const n = data.deliverables.filter((_, i) => isOn('deliverable', `${p.id}-${i}`)).length;
  return (
    <section className="today-side-card" data-track="build" aria-labelledby="proj-h">
      <h2 id="proj-h" className="today-label">Core {p.number} · weeks {p.weeks}</h2>
      <Link className="today-side-title" to={{ name: 'project', id: p.id }}>{p.title}</Link>
      <ProgressBar value={n / data.deliverables.length} size="sm" track="build" label={`${n} of ${data.deliverables.length} deliverables`} />
      <p className="hint"><span className="num">{n}/{data.deliverables.length}</span> deliverables</p>
    </section>
  );
}

export function ThisWeek({ day }: { day: number }) {
  const { plan } = useHub();
  const p = plan.phaseOf(day);
  if (!p.number) return null;
  const lines: [Track, string][] = [['learn', p.learn], ['build', p.build], ['interview', p.interview]];
  return (
    <section className="today-side-card" aria-labelledby="wk-h">
      <h2 id="wk-h" className="today-label">This week</h2>
      <dl className="today-week-lines">
        {lines.map(([k, v]) => (
          <div key={k} data-track={k}><dt><span className="today-cell" aria-hidden="true" />{TRACK_LABEL[k]}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export function HoursCard({ m, day }: { m: TodayModel; day: number }) {
  // Open on wide screens, folded on phones (keeps Today short).
  const [open] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(min-width: 901px)').matches);
  const { actions, plan, today, status, mode, items } = useHub();
  const entries = m.hours.filter((e) => e.day === day);
  const total = entries.reduce((a, e) => a + e.h, 0);
  const isToday = day === today && status === 'during' && mode !== 'public';
  const add = (track: Track, h: number) => {
    const id = actions.addHours(track, h, { day, src: 'manual' });
    actions.toast(`Logged ${fmtHours(h)} · ${TRACK_LABEL[track]} · day ${day}`, { action: { label: 'Undo', run: () => actions.remove('hours', id) } });
  };
  const del = (id: string, value: unknown, label: string) => {
    actions.remove('hours', id);
    actions.toast(`Removed ${label}`, { action: { label: 'Undo', run: () => actions.set('hours', id, value) } });
  };
  return (
    <details className="today-side-card today-hours" open={open}>
      <summary>
        <h2 className="today-label">Hours · {isToday ? 'today' : `day ${day}`}</h2>
        <span className="num today-hours-total">{fmtHours(total)}</span>
      </summary>
      {entries.length ? (
        <ul className="list-plain today-hours-list">
          {entries.map((e) => {
            const label = `${fmtHours(e.h)} ${TRACK_LABEL[e.track]}`;
            return (
              <li key={e.id} data-track={e.track}>
                <span className="today-cell" aria-hidden="true" />
                <span className="today-hours-what">{TRACK_LABEL[e.track]}</span>
                <span className="num">{fmtHours(e.h)}</span>
                <span className="hint">{e.src === 'focus' ? 'focus' : e.at ? new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                <Button variant="ghost" size="sm" icon="trash" label={`Delete ${label}`} onClick={() => del(e.id, items[`hours:${e.id}`], label)} />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hint">Nothing logged for {isToday ? 'today' : plan.fmtLong(day)} yet. Focus mode logs time for you.</p>
      )}
      <div className="today-hours-add" role="group" aria-label={`Log time to day ${day}`}>
        {TRACKS.map((k) => (
          <div key={k} className="today-hours-track" data-track={k}>
            <span className="today-hours-name"><span className="today-cell" aria-hidden="true" />{TRACK_LABEL[k]}</span>
            {([[0.25, '+15m'], [0.5, '+30m'], [1, '+1h']] as const).map(([h, l]) => (
              <button key={l} type="button" className="today-plus num" onClick={() => add(k, h)}>{l}<span className="visually-hidden"> ({fmtHours(h)}) to {TRACK_LABEL[k]}</span></button>
            ))}
          </div>
        ))}
      </div>
      <p className="hint">{plural(Math.round(m.hours.reduce((a, e) => a + e.h, 0) * 10) / 10, 'hour')} logged in all. <Link to={{ name: 'log' }}>Full log</Link></p>
    </details>
  );
}
