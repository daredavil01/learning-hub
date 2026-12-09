// Day header: the big condensed day numeral, date, week/phase, pace + checkpoint + streak chips,
// the day pager ([ ] and . keys) and the week strip (days of this week → /today/dN, week → /plan/wN).
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Icon, Kbd, ProgressBar } from '../../ui/index.ts';
import { fmtMin } from '../../lib/plan.ts';
import { nextCheckpoint, plural, taskState, type TodayModel } from './model.ts';

export function DayHeader({ day, m, onCatchUp }: { day: number; m: TodayModel | null; onCatchUp?: () => void }) {
  const hub = useHub();
  const { plan, today, status, mode } = hub;
  const phase = plan.phaseOf(day);
  const tasks = plan.tasksByDay[day];
  const done = hub.dayDone(day);
  const left = tasks.filter((t) => taskState(hub.get('task', t.id)) === 'open').reduce((a, t) => a + t.min, 0);
  const isToday = day === today && status === 'during' && mode !== 'public';
  const cp = nextCheckpoint(hub, day);
  const cpIn = cp ? cp.day - day : 0;
  const rel = mode === 'public' ? 'Sample day' : isToday ? 'Today' : status === 'during' && day === today - 1 ? 'Yesterday' : status === 'during' && day === today + 1 ? 'Tomorrow' : day < today ? 'Looking back' : 'Looking ahead';

  return (
    <header className="today-head">
      <div className="today-head-main">
        <h1 className="today-h1" aria-label={`Day ${day} of ${plan.days}${isToday ? ', today' : ''}`}>
          <span className="today-num" aria-hidden="true">{day}</span>
          <span className="today-of num" aria-hidden="true">/{plan.days}</span>
        </h1>
        <div className="today-head-text">
          <p className="eyebrow today-rel">{rel}</p>
          <p className="today-date">{plan.fmtFull(day)}</p>
          <p className="today-phase">
            {phase.number ? <Link to={{ name: 'week', week: phase.id }}>Week {phase.number}</Link> : <span>{phase.short}</span>}
            <span aria-hidden="true"> · </span>{phase.title}
          </p>
        </div>
      </div>

      <nav className="today-pager" aria-label="Days">
        <Link className="btn btn-secondary btn-icon btn-sm" aria-label={`Previous day (${day - 1})`} aria-keyshortcuts="[" to={{ name: 'today', day: Math.max(1, day - 1) }} aria-disabled={day <= 1 || undefined} tabIndex={day <= 1 ? -1 : undefined}><Icon name="chevron-left" size={16} /></Link>
        {(day !== today || status !== 'during') && mode !== 'public' ? (
          <Link className="btn btn-secondary btn-sm" to={{ name: 'today' }} aria-keyshortcuts=".">Today<kbd className="btn-kbd hide-sm" aria-hidden="true">.</kbd></Link>
        ) : (
          <span className="today-pager-keys hide-sm" aria-hidden="true"><Kbd>[</Kbd><Kbd>]</Kbd></span>
        )}
        <Link className="btn btn-secondary btn-icon btn-sm" aria-label={`Next day (${day + 1})`} aria-keyshortcuts="]" to={{ name: 'today', day: Math.min(plan.days, day + 1) }} aria-disabled={day >= plan.days || undefined} tabIndex={day >= plan.days ? -1 : undefined}><Icon name="chevron-right" size={16} /></Link>
      </nav>

      <ul className="list-plain today-chips today-head-chips" aria-label="Status">
        {isToday && m && (m.pace.status === 'on-track'
          ? <li><span className="chip chip-plain today-pace is-ok"><Icon name="check-circle" size={14} />On track</span></li>
          : <li><button type="button" className="chip chip-plain today-pace is-behind" onClick={onCatchUp} title={`${plural(m.pace.behind, 'block')} open, ${fmtMin(m.pace.missedMin)}`}>
              <Icon name="rotate" size={14} />{plural(m.behindDays, 'day')} behind<span className="visually-hidden">. Open catch-up options</span></button></li>)}
        {cp && (
          <li><Link className="chip chip-plain today-cp" to={{ name: 'plan' }} title={cp.title}>
            <Icon name="flag" size={14} />{cpIn === 0 ? 'Checkpoint today' : `Checkpoint in ${plural(cpIn, 'day')}`}
          </Link></li>
        )}
        {isToday && m && m.streak.current > 0 && (
          <li><span className="chip chip-plain today-streak" title={`Best ${m.streak.best} · ${plural(m.streak.freezes, 'rest token')} banked`}><Icon name="flame" size={14} /><span>{m.streak.current}-day streak</span></span></li>
        )}
      </ul>

      {tasks.length > 0 && (
        <div className="today-meter">
          <ProgressBar value={done / tasks.length} label={`${done} of ${tasks.length} blocks done`} size="sm" />
          <span className="today-meter-text"><span className="num">{done}/{tasks.length}</span> done{left ? <> · {fmtMin(left)} left</> : ''}</span>
        </div>
      )}
    </header>
  );
}

/** Seven cells for the viewed day's week (plan phase), each a link to that day. */
export function WeekStrip({ day }: { day: number }) {
  const hub = useHub();
  const { plan, today, status, mode } = hub;
  const phase = plan.phaseOf(day);
  const days = Array.from({ length: phase.end - phase.start + 1 }, (_, i) => phase.start + i);
  const L = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <nav className="today-week" aria-label={phase.number ? `Week ${phase.number} days` : `${phase.title} days`}>
      <div className="today-week-head">
        <span className="today-label">{phase.number ? `Week ${phase.number}` : phase.short}</span>
        {phase.number ? <Link className="link-btn today-sec-link" to={{ name: 'week', week: phase.id }}>Week page <Icon name="arrow-right" size={14} /></Link> : null}
      </div>
      <ol className="list-plain today-week-cells">
        {days.map((d) => {
          const tasks = plan.tasksByDay[d];
          const n = hub.dayDone(d);
          const neutral = plan.isRestDay(d) || plan.isRaceDay(d);
          const state = neutral ? 'rest' : tasks.length && n >= tasks.length ? 'done' : n > 0 ? 'part' : status === 'during' && mode !== 'public' && d < today ? 'missed' : 'open';
          const word = { rest: plan.isRaceDay(d) ? 'race day' : 'rest day', done: 'all done', part: `${n} of ${tasks.length} done`, missed: 'nothing ticked', open: tasks.length ? `${tasks.length} blocks` : '' }[state];
          return (
            <li key={d}>
              <Link to={{ name: 'today', day: d }} className={`today-wd is-${state} ${d === day ? 'is-current' : ''} ${d === today && status === 'during' && mode !== 'public' ? 'is-today' : ''}`}
                aria-current={d === day ? 'page' : undefined}>
                <span className="visually-hidden">Day {d}, {plan.fmtLong(d)}, {word}</span>
                <span className="today-wd-dow" aria-hidden="true">{L[plan.dowOf(d)]}</span>
                <span className="today-wd-n num" aria-hidden="true">{d}</span>
                <span className="today-wd-bar" aria-hidden="true" style={{ '--v': tasks.length ? n / tasks.length : 0 } as React.CSSProperties} />
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
