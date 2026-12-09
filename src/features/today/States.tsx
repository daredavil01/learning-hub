// Special Today states: before the start (countdown + prep), rest and race days, and plan complete
// (finish screen with summary, share card link, "Start a new run" and "Keep practising").
import { useMemo, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Button, DayGrid, Dialog, Icon, ProgressBar, TRACK_LABEL, type DayCell } from '../../ui/index.ts';
import { addDaysIso, daysBetweenIso, fmtMin, nextMondayIso, parseDate, toIso } from '../../lib/plan.ts';
import { newId, noteText, stamp } from '../../lib/store.ts';
import { fill, fmtHours, plural, TRACKS, type TodayModel } from './model.ts';
import { DayCapture } from './Capture.tsx';

export function BeforeStart({ m }: { m: TodayModel }) {
  const { plan, data, now, actions } = useHub();
  const n = plan.startsIn(now);
  const w1 = plan.phaseOf(1);
  const guide = data.week_guides?.[w1.id];
  const first = plan.tasksByDay[1];
  return (
    <div className="today today-state">
      <header className="today-hero bg-grid">
        <p className="eyebrow">Plan starts {plan.fmtFull(1)}</p>
        <h1 className="today-hero-h1">
          <span className="today-num">{n}</span>
          <span className="today-hero-word">{n === 1 ? data.copy.today.before_one : data.copy.today.before_many}</span>
        </h1>
        <p className="lede">{fill(data.copy.today.before_lede, { title: data.meta.title, days: String(plan.days), weeks: String(plan.phases.filter((p) => p.number).length) })}</p>
        <div className="row">
          <Link className="btn btn-signal btn-lg" to={{ name: 'today', day: 1 }}><Icon name="eye" size={18} />Preview day 1</Link>
          <Button onClick={() => actions.setSetting('start_date', toIso(now))}>Start today instead</Button>
          <Button variant="ghost" icon="settings" onClick={() => actions.open('settings')}>Change start date</Button>
        </div>
      </header>
      <div className="today-grid">
        <div className="today-main stack">
          <section className="today-sec" aria-labelledby="prep-h">
            <h2 id="prep-h" className="today-h2">Week 1 · {w1.title}</h2>
            {guide?.why && <p>{guide.why}</p>}
            {guide?.objectives?.length ? (
              <ul className="today-objectives">{guide.objectives.slice(0, 4).map((o) => <li key={o}>{o}</li>)}</ul>
            ) : null}
            <Link className="link-btn" to={{ name: 'week', week: w1.id }}>Week 1 page <Icon name="arrow-right" size={14} /></Link>
          </section>
          <section className="today-sec" aria-labelledby="d1-h">
            <h2 id="d1-h" className="today-h2">Day 1 blocks</h2>
            <ul className="list-plain today-rows">
              {first.map((t) => (
                <li key={t.id} className="today-row is-open" data-track={t.hours}>
                  <span className="today-cell today-cell-lg" aria-hidden="true" />
                  <div className="today-row-main"><span className="today-row-title">{t.title}</span>
                    <span className="today-row-meta">{TRACK_LABEL[t.hours]} · <span className="num">{fmtMin(t.min)}</span></span></div>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="today-side stack" aria-label="Before you start">
          <section className="today-side-card">
            <h2 className="today-label">Targets</h2>
            <dl className="today-week-lines">
              {TRACKS.map((k) => <div key={k} data-track={k}><dt><span className="today-cell" aria-hidden="true" />{TRACK_LABEL[k]}</dt><dd className="num">{data.meta.hours[k]} h</dd></div>)}
            </dl>
            <p className="hint">{data.copy.weekly_hours}</p>
          </section>
          {m.streak.activeDays > 0 && <p className="hint">You have already been active on {plural(m.streak.activeDays, 'day')}.</p>}
        </aside>
      </div>
    </div>
  );
}

export function NeutralDay({ day, m }: { day: number; m: TodayModel }) {
  const { plan, data, hoursTotal, isOn } = useHub();
  const race = plan.race!;
  const isRace = plan.isRaceDay(day);
  const event = race.event ?? race.title;
  const text = fill(isRace ? data.copy.race_day : data.copy.rest_day, { event });
  const cps = data.checkpoints.filter((c) => isOn('checkpoint', c.id)).length;
  return (
    <section className={`today-neutral bg-grid ${isRace ? 'is-race' : 'is-rest'}`} aria-labelledby="neutral-h">
      <span className="today-neutral-icon" aria-hidden="true"><Icon name={isRace ? 'flag' : 'coffee'} size={26} /></span>
      <h2 id="neutral-h" className="today-neutral-title">{isRace ? event : 'Rest day'}</h2>
      <p className="today-neutral-text">{text}</p>
      <dl className="today-stats">
        <div><dt>logged so far</dt><dd className="num">{Math.round(hoursTotal * 10) / 10} h</dd></div>
        {isRace ? <div><dt>day streak</dt><dd className="num">{m.streak.current}</dd></div> : <div><dt>checkpoints</dt><dd className="num">{cps}/{data.checkpoints.length}</dd></div>}
        <div><dt>{isRace ? 'days left after today' : 'plan resumes'}</dt><dd className="num">{isRace ? plan.days - day : `day ${race.end + 1}`}</dd></div>
      </dl>
    </section>
  );
}

export function Finish({ m }: { m: TodayModel }) {
  const hub = useHub();
  const { plan, data, items, hoursByTrack, hoursTotal, isOn, dayDone, mode } = hub;
  const [newRun, setNewRun] = useState(false);
  const stats = useMemo(() => {
    let blocks = 0, done = 0;
    for (let d = 1; d <= plan.days; d++) { blocks += plan.tasksByDay[d].length; done += dayDone(d); }
    const notes = Object.entries(items).filter(([k, v]) => k.startsWith('note:') && noteText(v).trim()).length;
    const cps = data.checkpoints.filter((c) => isOn('checkpoint', c.id)).length;
    return { blocks, done, notes, cps };
  }, [items, plan]);
  const cells: DayCell[] = Array.from({ length: plan.days }, (_, i) => {
    const d = i + 1, n = plan.tasksByDay[d].length, k = dayDone(d);
    const neutral = plan.isRestDay(d) || plan.isRaceDay(d);
    const frac = n ? k / n : 0;
    return {
      day: d, level: Math.round(frac * 4) as DayCell['level'],
      state: neutral ? 'rest' : n && k >= n ? 'done' : k === 0 ? 'missed' : undefined,
      checkpoint: data.checkpoints.some((c) => c.day === d),
      label: `Day ${d}: ${neutral ? 'rest' : `${k} of ${n} blocks`}`,
    };
  });
  const target = data.meta.hours.learn + data.meta.hours.build + data.meta.hours.interview;
  return (
    <div className="today today-state">
      <header className="today-hero today-finish bg-grid">
        <div className="today-finish-text">
          <p className="eyebrow">{plan.fmtFull(1)} – {plan.fmtFull(plan.days)}</p>
          <h1 className="today-hero-h1"><span className="today-num">{plan.days}</span><span className="today-hero-word">{data.copy.today.finish_title}</span></h1>
          <p className="lede">{fill(mode === 'public' ? data.copy.today.finish_public : data.copy.today.finish_user, { title: data.meta.title, days: String(plan.days) })}</p>
          <div className="row">
            <Link className="btn btn-signal btn-lg" to={{ name: 'progress' }}><Icon name="share" size={18} />Share card</Link>
            <Button size="lg" icon="rotate" onClick={() => hub.actions.requireWorkspace(() => setNewRun(true))}>Start a new run</Button>
            <Link className="btn btn-ghost btn-lg" to={{ name: 'practice' }}>Keep practising <Icon name="arrow-right" size={18} /></Link>
          </div>
        </div>
        <DayGrid cells={cells} startDow={plan.dowOf(1)} size="lg" label={`Your ${plan.days} days`} summary={`${stats.done} of ${stats.blocks} blocks done`}
          onSelect={(d) => hub.actions.navigate({ name: 'today', day: d })} />
      </header>
      <dl className="today-kpis">
        <div><dt>Blocks done</dt><dd className="num">{stats.done}<small>/{stats.blocks}</small></dd></div>
        <div><dt>Hours logged</dt><dd className="num">{Math.round(hoursTotal)}<small>/{target} h</small></dd></div>
        <div><dt>Active days</dt><dd className="num">{m.streak.activeDays}</dd></div>
        <div><dt>Best streak</dt><dd className="num">{m.streak.best}</dd></div>
        <div><dt>Checkpoints</dt><dd className="num">{stats.cps}<small>/{data.checkpoints.length}</small></dd></div>
        <div><dt>Days logged</dt><dd className="num">{stats.notes}</dd></div>
      </dl>
      <section className="today-sec today-finish-hours" aria-labelledby="fh-h">
        <h2 id="fh-h" className="today-h2">Hours by track</h2>
        {TRACKS.map((k) => (
          <div key={k} className="today-track-bar" data-track={k}>
            <span className="today-hours-name"><span className="today-cell" aria-hidden="true" />{TRACK_LABEL[k]}</span>
            <ProgressBar value={hoursByTrack[k] / data.meta.hours[k]} track={k} label={`${TRACK_LABEL[k]}: ${fmtHours(hoursByTrack[k])} of ${data.meta.hours[k]} h`} />
            <span className="num">{Math.round(hoursByTrack[k] * 10) / 10}/{data.meta.hours[k]} h</span>
          </div>
        ))}
      </section>
      <DayCapture day={plan.days} compact />
      <NewRunDialog open={newRun} onClose={() => setNewRun(false)} left={stats.blocks - stats.done} />
    </div>
  );
}

export function NewRunDialog({ open, onClose, left }: { open: boolean; onClose: () => void; left: number }) {
  const { now, settings, actions, plan } = useHub();
  const [pick, setPick] = useState<'today' | 'monday' | 'date'>('monday');
  const [date, setDate] = useState(nextMondayIso(now));
  const to = pick === 'today' ? toIso(now) : pick === 'monday' ? nextMondayIso(now) : date;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(to);
  const start = () => {
    if (!valid) return;
    const from = settings.startDate;
    const id = `shift.${newId()}`;
    actions.set('plan', id, stamp({ from, to, days: daysBetweenIso(from, to), run: true }));
    actions.setSetting('start_date', to);
    actions.toast(`New run starts ${to}. Your progress stays.`, { tone: 'success', action: { label: 'Undo', run: () => { actions.setSetting('start_date', from); actions.remove('plan', id); } } });
    onClose();
    actions.navigate({ name: 'today' });
  };
  return (
    <Dialog open={open} onClose={onClose} title="Start a new run" size="sm"
      description={`Pick a new day 1. Ticks, notes, hours and cards stay, so the new run shows what is left: ${plural(left, 'block')} you skipped or missed.`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={start} disabled={!valid}>Start run</Button></>}>
      <fieldset className="segmented">
        <legend className="label">Day 1</legend>
        <div className="segmented-row">
          {([['today', 'Today'], ['monday', 'Next Monday'], ['date', 'Pick a date']] as const).map(([v, l]) => (
            <label key={v} className="segmented-opt"><input type="radio" name="newrun" checked={pick === v} onChange={() => setPick(v)} /><span>{l}</span></label>
          ))}
        </div>
      </fieldset>
      {pick === 'date' && <label className="stack-sm"><span className="label">Start date</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>}
      {valid && <p className="hint">Day 1 is {parseDate(to).toDateString()}; day {plan.days} is {parseDate(addDaysIso(to, plan.days - 1)).toDateString()}.</p>}
    </Dialog>
  );
}
