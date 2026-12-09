// Falling behind (research/05 §7, ux-proposal §4.4): a calm banner, then a sheet with three ways back,
// each with a preview and an Undo. Never moves the plan silently.
//   Shift      → setting:start_date + plan:shift.{id} { at, from, to, days }
//   Catch-up   → plan:catchup.{YYYY-MM-DD} { at, tasks, min } (frozen list, shown on that date)
//   Skip ahead → task:{id} { at, skipped: true } for each missed block (resolved, not done)
import { useId, useMemo, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Button, Checkbox, Chip, Icon, Sheet, TRACK_LABEL } from '../../ui/index.ts';
import { addDaysIso, createPlan, fmtMin, parseDate, toIso } from '../../lib/plan.ts';
import { backlog, catchupDay } from '../../lib/catchup.ts';
import { newId, stamp } from '../../lib/store.ts';
import { safeGet, safeSet } from '../../app/hub.tsx';
import { fill, nextCheckpoint, plural, taskState, type CatchupRec, type TodayModel } from './model.ts';

const DISMISS_KEY = 'ai60-catchup-dismissed';
const BUDGETS = [60, 120, 180, 240, 300];
type Option = 'shift' | 'catchup' | 'skip';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtIso = (iso: string) => { const d = parseDate(iso); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };

export const catchupDismissed = (todayKey: string) => safeGet(DISMISS_KEY) === todayKey;

/** Banner shown on today's page when the learner is behind. */
export function CatchUpBanner({ m, onOpen, onDismiss }: { m: TodayModel; onOpen: () => void; onDismiss: () => void }) {
  const { plan, data } = useHub();
  const last = m.lastActive ? `last active ${plan.fmtLong(m.lastActive)}` : null;
  return (
    <section className="today-banner" aria-labelledby="catchup-h">
      <span className="today-banner-icon" aria-hidden="true"><Icon name="rotate" size={18} /></span>
      <div className="today-banner-text">
        <h2 id="catchup-h" className="today-banner-title">{fill(data.copy.today.welcome_back, { behind: plural(m.behindDays, 'day') })}</h2>
        <p>{plural(m.pace.behind, 'block')} open, about {fmtMin(m.pace.missedMin)}{last ? ` · ${last}` : ''}. Pick a way back; every option can be undone.</p>
      </div>
      <div className="today-banner-actions">
        <Button variant="primary" size="sm" onClick={onOpen}>Catch-up options</Button>
        <Button variant="ghost" size="sm" onClick={onDismiss}>Not now</Button>
      </div>
    </section>
  );
}

export function dismissCatchup(todayKey: string) { safeSet(DISMISS_KEY, todayKey); }

export function CatchUpSheet({ open, onClose, m }: { open: boolean; onClose: () => void; m: TodayModel }) {
  const hub = useHub();
  const { plan, data, settings, actions, today } = hub;
  const [opt, setOpt] = useState<Option | null>(null);
  const [when, setWhen] = useState(0); // index into dateOpts
  const [budget, setBudget] = useState(180);
  const name = useId();
  const choice: Option = opt ?? (m.recommended === 'shift' && m.shift ? 'shift' : m.pace.behind ? 'catchup' : 'skip');

  // Catch-up date choices: today, tomorrow, and the next Saturday (if further out). Within the plan.
  const dateOpts = useMemo(() => {
    const out: { day: number; label: string }[] = [{ day: today, label: 'Today' }];
    if (today + 1 <= plan.days) out.push({ day: today + 1, label: 'Tomorrow' });
    for (let d = today + 2; d <= Math.min(plan.days, today + 7); d++) if (plan.dowOf(d) === 5) { out.push({ day: d, label: plan.fmtLong(d) }); break; }
    return out;
  }, [today, plan]);
  const target = dateOpts[Math.min(when, dateOpts.length - 1)];
  const fill = useMemo(() => catchupDay(m.input, budget), [m.input, budget]);
  const missed = useMemo(() => backlog(m.input), [m.input]);

  const from = settings.startDate;
  const to = addDaysIso(from, m.shift);
  const shifted = useMemo(() => createPlan(data, { startDate: to, skipRace: settings.skipRace }), [data, to, settings.skipRace]);
  const cp = nextCheckpoint(hub, today);

  const apply = () => {
    if (choice === 'shift' && m.shift) {
      const id = `shift.${newId()}`;
      actions.set('plan', id, stamp({ from, to, days: m.shift }));
      actions.setSetting('start_date', to);
      actions.toast(`Plan moved by ${plural(m.shift, 'day')}. It now ends ${shifted.fmtLong(plan.days)}.`, {
        tone: 'success',
        action: { label: 'Undo', run: () => { actions.setSetting('start_date', from); actions.remove('plan', id); } },
      });
    } else if (choice === 'catchup' && fill.tasks.length && target) {
      const iso = toIso(plan.dateOf(target.day));
      const prev = hub.get('plan', `catchup.${iso}`);
      actions.set('plan', `catchup.${iso}`, stamp({ tasks: fill.tasks.map((t) => t.id), min: fill.minutes }));
      actions.toast(`Catch-up day set for ${target.label.toLowerCase() === 'today' ? 'today' : plan.fmtLong(target.day)}: ${plural(fill.tasks.length, 'block')}.`, {
        tone: 'success',
        action: { label: 'Undo', run: () => (prev ? actions.set('plan', `catchup.${iso}`, prev) : actions.remove('plan', `catchup.${iso}`)) },
      });
      if (target.day !== today) actions.navigate({ name: 'today', day: target.day });
    } else if (choice === 'skip' && missed.length) {
      const ids = missed.map((t) => t.id);
      actions.setMany(ids.map((id) => ['task', id, stamp({ skipped: true })]));
      actions.toast(`Skipped ${plural(ids.length, 'missed block')}. They no longer count as behind.`, {
        tone: 'success',
        action: { label: 'Undo', run: () => actions.removeMany(ids.map((id) => ['task', id] as ['task', string])) },
      });
    } else return;
    onClose();
  };

  const radio = (value: Option, title: string, hint: React.ReactNode, disabled = false) => (
    <label className={`today-opt ${choice === value ? 'is-on' : ''} ${disabled ? 'is-off' : ''}`}>
      <input type="radio" name={name} value={value} checked={choice === value} disabled={disabled} onChange={() => setOpt(value)} />
      <span className="today-opt-text"><span className="today-opt-title">{title}{m.recommended === value && !disabled && <Chip tone="neutral" plain>Suggested</Chip>}</span><span className="today-opt-hint">{hint}</span></span>
    </label>
  );

  return (
    <Sheet open={open} onClose={onClose} title="Get back on plan" description={`${plural(m.pace.behind, 'block')} open from earlier days, about ${fmtMin(m.pace.missedMin)}.`}
      footer={<><Button variant="ghost" onClick={onClose}>Not now</Button><Button variant="primary" onClick={apply}
        disabled={(choice === 'shift' && !m.shift) || (choice === 'catchup' && !fill.tasks.length) || (choice === 'skip' && !missed.length)}>
        {choice === 'shift' ? `Shift by ${plural(m.shift, 'day')}` : choice === 'catchup' ? 'Plan catch-up day' : `Skip ${plural(missed.length, 'block')}`}</Button></>}>
      <fieldset className="today-opts">
        <legend className="visually-hidden">Choose one</legend>
        {radio('shift', m.shift ? `Shift the plan by ${plural(m.shift, 'day')}` : 'Shift the plan',
          m.shift ? `Day ${today} becomes day ${Math.max(1, today - m.shift)}. Ticks stay on their plan days.`
            : m.shiftBlockedByRace ? `Not while the ${plan.race?.event ?? 'race'} is ahead: it is a fixed date. You can skip the race in Settings.`
              : 'Offered after 2 or more untouched days in a row.', !m.shift)}
        {radio('catchup', 'Plan a catch-up day', 'A frozen list of missed blocks for one day: build first, then learn, then interview.', !missed.length)}
        {radio('skip', 'Skip ahead', 'Mark the missed blocks as skipped (not done) and carry on from today.', !missed.length)}
      </fieldset>

      <div className="today-preview" aria-live="polite">
        <p className="today-label">Preview</p>
        {choice === 'shift' && m.shift > 0 && (
          <dl className="today-diff">
            <div><dt>Day 1</dt><dd><s>{fmtIso(from)}</s> <Icon name="arrow-right" size={13} /> {fmtIso(to)}</dd></div>
            <div><dt>Day {plan.days}</dt><dd><s>{plan.fmtLong(plan.days)}</s> <Icon name="arrow-right" size={13} /> {shifted.fmtLong(plan.days)}</dd></div>
            {cp && <div><dt>Checkpoint · day {cp.day}</dt><dd><s>{plan.fmtLong(cp.day)}</s> <Icon name="arrow-right" size={13} /> {shifted.fmtLong(cp.day)}</dd></div>}
            {m.shiftedSoFar > 0 && <div><dt>Shifted so far</dt><dd>{plural(m.shiftedSoFar, 'day')} (cap 14)</dd></div>}
          </dl>
        )}
        {choice === 'catchup' && (
          <div className="stack-sm">
            <div className="today-seg" role="radiogroup" aria-label="Catch-up date">
              {dateOpts.map((o, i) => (
                <button key={o.day} type="button" role="radio" aria-checked={i === when} className="today-seg-opt" onClick={() => setWhen(i)}>{o.label}</button>
              ))}
            </div>
            <label className="today-budget">
              <span>Time budget</span>
              <select className="select" value={budget} onChange={(e) => setBudget(Number(e.target.value))}>
                {BUDGETS.map((b) => <option key={b} value={b}>{fmtMin(b)}</option>)}
              </select>
            </label>
            <ul className="list-plain today-preview-list">
              {fill.tasks.map((t) => (
                <li key={t.id}><span className="today-cell" data-track={t.kind === 'capture' ? 'learn' : t.kind} aria-hidden="true" />
                  <span className="today-preview-title">{plan.tasksByDay[t.day].find((x) => x.id === t.id)?.title}</span>
                  <span className="num muted">d{t.day} · {fmtMin(t.min)}</span></li>
              ))}
            </ul>
            <p className="hint">{fmtMin(fill.minutes)} planned{fill.left ? ` · ${plural(fill.left, 'more block')} stay in the backlog` : ''}.</p>
          </div>
        )}
        {choice === 'skip' && (
          <p className="hint">{plural(missed.length, 'block')} from {missed.length ? `day ${missed[0].day}` : '—'} to day {missed.at(-1)?.day ?? '—'} become “skipped”. Skipped counts as neither done nor behind.</p>
        )}
      </div>

      {m.shifts.length > 0 && (
        <details className="today-history">
          <summary>Plan history ({m.shifts.length})</summary>
          <ul className="list-plain">
            {m.shifts.map(([id, s]) => (
              <li key={id}>{s.run ? 'New run' : `Shifted ${plural(s.days, 'day')}`}: {fmtIso(s.from)} → {fmtIso(s.to)}
                {s.to === settings.startDate && (
                  <button type="button" className="link-btn" onClick={() => { actions.setSetting('start_date', s.from); actions.remove('plan', id); actions.toast('Start date restored.'); }}>Undo</button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Sheet>
  );
}

/** The frozen catch-up list on its date. Ticking writes the original task ids. */
export function CatchupDayList({ day }: { day: number }) {
  const hub = useHub();
  const { plan, actions } = hub;
  const iso = toIso(plan.dateOf(day));
  const rec = hub.get('plan', `catchup.${iso}`) as CatchupRec | undefined;
  if (!rec?.tasks?.length) return null;
  const byId = new Map(plan.tasksByDay.flat().map((t) => [t.id, t]));
  const tasks = rec.tasks.map((id) => byId.get(id)).filter((t): t is NonNullable<typeof t> => !!t);
  const done = tasks.filter((t) => taskState(hub.get('task', t.id)) !== 'open').length;
  return (
    <section className="today-sec today-catchup" aria-labelledby="cu-h">
      <div className="today-sec-head">
        <h2 id="cu-h" className="today-h2">Catch-up day</h2>
        <span className="num muted">{done}/{tasks.length} · {fmtMin(rec.min)}</span>
        <button type="button" className="link-btn today-sec-link" onClick={() => {
          actions.remove('plan', `catchup.${iso}`);
          actions.toast('Catch-up day removed.', { action: { label: 'Undo', run: () => actions.set('plan', `catchup.${iso}`, rec) } });
        }}>Remove</button>
      </div>
      <ul className="list-plain today-rows">
        {tasks.map((t) => {
          const d = Number(t.id.slice(1, t.id.indexOf('-')));
          return (
            <li key={t.id} className="today-row" data-track={t.hours}>
              <Checkbox checked={hub.isOn('task', t.id)} onChange={(on) => actions.toggle('task', t.id, on)} track={t.hours} hideLabel label={`Mark “${t.title}” done`} />
              <div className="today-row-main">
                <span className="today-row-title">{t.title}</span>
                <span className="today-row-meta"><span className="today-cell" aria-hidden="true" />{TRACK_LABEL[t.hours]} · {fmtMin(t.min)} · from <Link to={{ name: 'today', day: d }}>day {d}</Link></span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
