// The day's blocks: the Now block (expanded), Later rows, carried-over rows and the day-complete card.
// One-click ticks (24 px+ targets). Ticking by hand offers to log the planned minutes in a toast.
import { useEffect, useRef, useState } from 'react';
import { useHub, type Hub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Badge, Button, Checkbox, Icon, TRACK_LABEL } from '../../ui/index.ts';
import { fmtMin, type Task } from '../../lib/plan.ts';
import { stamp } from '../../lib/store.ts';
import { BuildDetails, hasBuildDetails, stepId } from './BuildDetails.tsx';
import { taskState } from './model.ts';

const dayOfId = (id: string) => Number(id.slice(1, id.indexOf('-')));
const KIND_LABEL: Record<Task['kind'], string> = { learn: 'Learn', build: 'Build', interview: 'Interview', capture: 'Capture' };

/** Tick or untick a block. Learn blocks built from a resource tick that resource too (one tick path). */
export function tickBlock(hub: Hub, t: Task, on: boolean, logDay: number, offerLog = true) {
  const { actions, data, plan } = hub;
  actions.toggle('task', t.id, on);
  if (!on) return;
  if (t.kind === 'learn' && t.url) {
    const week = plan.phaseOf(dayOfId(t.id)).id;
    const r = data.resources.find((x) => x.url === t.url && x.week === week);
    if (r && !hub.isOn('resource', r.id)) actions.toggle('resource', r.id, true);
  }
  if (offerLog && t.kind !== 'capture') {
    actions.toast(`Done. Log ${fmtMin(t.min)} to ${TRACK_LABEL[t.hours]}?`, {
      action: { label: 'Log time', run: () => {
        const id = actions.addHours(t.hours, t.min / 60, { day: logDay, src: 'manual' });
        actions.toast(`Logged ${fmtMin(t.min)} · ${TRACK_LABEL[t.hours]}`, { action: { label: 'Undo', run: () => actions.remove('hours', id) } });
      } },
    });
  }
}

export function skipBlock(hub: Hub, t: Task) {
  const { actions } = hub;
  const prev = hub.get('task', t.id);
  actions.set('task', t.id, stamp({ skipped: true }));
  actions.toast(`Skipped “${t.title.length > 40 ? `${t.title.slice(0, 38)}…` : t.title}”`, {
    action: { label: 'Undo', run: () => (prev === undefined ? actions.remove('task', t.id) : actions.set('task', t.id, prev)) },
  });
}

/** Small "more" menu (skip, log planned time). Closes on Esc and outside click. */
function MoreMenu({ t, logDay, label }: { t: Task; logDay: number; label: string }) {
  const hub = useHub();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const state = taskState(hub.get('task', t.id));
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector<HTMLElement>('button')?.focus(); } };
    addEventListener('mousedown', off);
    addEventListener('keydown', esc);
    ref.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    return () => { removeEventListener('mousedown', off); removeEventListener('keydown', esc); };
  }, [open]);
  const item = (icon: Parameters<typeof Icon>[0]['name'], text: string, run: () => void) => (
    <button type="button" role="menuitem" className="menu-item" onClick={() => { setOpen(false); run(); }}><Icon name={icon} size={16} />{text}</button>
  );
  return (
    <div className="today-more" ref={ref}>
      <Button variant="ghost" size="sm" icon="more" label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} />
      {open && (
        <div className="menu today-menu" role="menu" aria-label={label}>
          {t.kind !== 'capture' && item('clock', `Log ${fmtMin(t.min)} to ${TRACK_LABEL[t.hours]}`, () => {
            const id = hub.actions.addHours(t.hours, t.min / 60, { day: logDay, src: 'manual' });
            hub.actions.toast(`Logged ${fmtMin(t.min)} · ${TRACK_LABEL[t.hours]}`, { action: { label: 'Undo', run: () => hub.actions.remove('hours', id) } });
          })}
          {state === 'open' && item('arrow-right', 'Skip this block', () => skipBlock(hub, t))}
          {state === 'skipped' && item('undo', 'Un-skip', () => hub.actions.remove('task', t.id))}
          {dayOfId(t.id) !== logDay && item('calendar', `Open day ${dayOfId(t.id)}`, () => hub.actions.navigate({ name: 'today', day: dayOfId(t.id) }))}
        </div>
      )}
    </div>
  );
}

/** Practice links for interview blocks. */
function PracticeLink({ t }: { t: Task }) {
  if (t.kind !== 'interview') return null;
  const dsa = /dsa/i.test(t.id) || /^DSA/i.test(t.title);
  return (
    <Link className="link-btn today-more-link" to={{ name: dsa ? 'dsa' : 'practice' }}>
      {dsa ? 'Count problems in Practice › DSA' : 'Open Practice'} <Icon name="arrow-right" size={14} />
    </Link>
  );
}

export function NowBlock({ t, day, onFocus, carried }: { t: Task; day: number; onFocus: (t: Task) => void; carried?: boolean }) {
  const hub = useHub();
  const week = hub.plan.phaseOf(dayOfId(t.id));
  const [drawer, setDrawer] = useState(false);
  const steps = week.build_steps ?? [];
  const stepsDone = steps.filter((_, i) => hub.isOn('task', stepId(week.id, i))).length;
  const showDrawer = t.kind === 'build' && hasBuildDetails(week);
  return (
    <section className="today-now card" data-track={t.hours} aria-labelledby="now-h">
      <div className="today-now-head">
        <h2 id="now-h" className="today-now-label"><span className="today-now-dot" aria-hidden="true" />Now</h2>
        <span className="chip" data-track={t.hours}>{KIND_LABEL[t.kind]}</span>
        <span className="num today-now-min"><Icon name="clock" size={14} />{fmtMin(t.min)}</span>
        {carried && <Badge tone="warn">From day {dayOfId(t.id)}</Badge>}
      </div>
      <h3 className="today-now-title">
        {t.url ? <a href={t.url} target="_blank" rel="noopener">{t.title}<Icon name="arrow-up-right" size={18} /><span className="visually-hidden"> (opens in a new tab)</span></a> : t.title}
      </h3>
      {t.sub && <p className="today-now-sub">{t.sub}</p>}
      <div className="today-now-actions">
        <Button variant="signal" size="lg" icon="play" onClick={() => onFocus(t)} aria-keyshortcuts="F">Start focus<kbd className="btn-kbd hide-sm" aria-hidden="true">F</kbd></Button>
        <Checkbox className="today-done" size="lg" checked={hub.isOn('task', t.id)} onChange={(on) => tickBlock(hub, t, on, day)} track={t.hours}
          label={<>Done<span className="visually-hidden">: {t.title}</span></>} />
        <MoreMenu t={t} logDay={day} label={`More for “${t.title}”`} />
      </div>
      {(showDrawer || t.kind === 'interview') && (
        <div className="today-now-foot">
          {showDrawer && (
            <button type="button" className="today-drawer-btn" aria-expanded={drawer} aria-controls="now-drawer" onClick={() => setDrawer(!drawer)}>
              <Icon name={drawer ? 'chevron-up' : 'chevron-down'} size={16} />
              {drawer ? 'Hide build details' : 'Build steps, project and references'}
              {steps.length > 0 && <span className="num muted">{stepsDone}/{steps.length}</span>}
            </button>
          )}
          <PracticeLink t={t} />
        </div>
      )}
      {showDrawer && <div id="now-drawer" hidden={!drawer}>{drawer && <BuildDetails week={week} />}</div>}
    </section>
  );
}

export function BlockRow({ t, day, onFocus, selected, carried, onSelect }: { t: Task; day: number; onFocus: (t: Task) => void; selected?: boolean; carried?: boolean; onSelect?: () => void }) {
  const hub = useHub();
  const state = taskState(hub.get('task', t.id));
  const from = dayOfId(t.id);
  return (
    <li className={`today-row is-${state} ${selected ? 'is-selected' : ''}`} data-track={t.hours} data-task={t.id} onFocusCapture={onSelect}>
      <Checkbox checked={state === 'done'} onChange={(on) => tickBlock(hub, t, on, day)} track={t.hours} hideLabel label={`Mark “${t.title}” done`} />
      <div className="today-row-main">
        <span className="today-row-title">
          {t.url ? <a href={t.url} target="_blank" rel="noopener">{t.title}<Icon name="arrow-up-right" size={13} /></a> : t.title}
        </span>
        <span className="today-row-meta">
          <span className="today-cell" aria-hidden="true" />{KIND_LABEL[t.kind]} · <span className="num">{fmtMin(t.min)}</span>
          {carried && <> · from <Link to={{ name: 'today', day: from }}>day {from}</Link></>}
          {state === 'skipped' && <> · <Badge>Skipped</Badge></>}
          {t.sub && state === 'open' && <span className="today-row-sub hide-sm"> · {t.sub}</span>}
        </span>
      </div>
      <div className="today-row-actions">
        {state === 'open' && t.kind !== 'capture' && <Button variant="ghost" size="sm" icon="play" label={`Start focus: ${t.title}`} onClick={() => onFocus(t)} />}
        {carried && state === 'open' && <Button variant="ghost" size="sm" onClick={() => skipBlock(hub, t)}>Skip</Button>}
        <MoreMenu t={t} logDay={day} label={`More for “${t.title}”`} />
      </div>
    </li>
  );
}

export function DayComplete({ day, onNext }: { day: number; onNext?: boolean }) {
  const { plan, dayDone, today } = useHub();
  const tasks = plan.tasksByDay[day];
  const next = day < plan.days ? plan.tasksByDay[day + 1]?.[0] : undefined;
  return (
    <section className="today-complete card" aria-labelledby="done-h">
      <span className="today-complete-mark" aria-hidden="true"><Icon name="check" size={26} /></span>
      <div>
        <h2 id="done-h" className="today-complete-title">{day === today ? 'Today is done' : `Day ${day} is done`}</h2>
        <p className="muted">{dayDone(day)} of {tasks.length} blocks ticked.{next ? <> Next up: <strong>{next.title}</strong> · {fmtMin(next.min)}.</> : ''}</p>
      </div>
      {onNext && day < plan.days && <Link className="btn btn-secondary btn-sm" to={{ name: 'today', day: day + 1 }}>Day {day + 1} <Icon name="arrow-right" size={14} /></Link>}
    </section>
  );
}
