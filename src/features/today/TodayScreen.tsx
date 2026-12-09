// Today (/today, /today/d{n}): the "do" lens. Picks the state (before start, plan complete, sample day
// for visitors, rest/race, a normal day), then lays out header → catch-up → Now → Later → capture,
// with a side column (review, project, this week, hours). Focus mode overlays it.
// Keys: [ ] previous/next day · . today · J/K select block · X tick · F focus · S skip · N capture.
import { useEffect, useRef, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { useShortcut } from '../../app/shortcuts.ts';
import { Button, Icon } from '../../ui/index.ts';
import { toIso, type Task } from '../../lib/plan.ts';
import { BlockRow, DayComplete, NowBlock, skipBlock, tickBlock } from './Blocks.tsx';
import { DayCapture, type CaptureHandle } from './Capture.tsx';
import { CatchUpBanner, CatchUpSheet, CatchupDayList, catchupDismissed, dismissCatchup } from './CatchUp.tsx';
import { DayHeader, WeekStrip } from './DayHeader.tsx';
import { FocusMode, savedFocus } from './FocusMode.tsx';
import { HoursCard, ProjectCard, ReviewCard, ThisWeek } from './Side.tsx';
import { BeforeStart, Finish, NeutralDay } from './States.tsx';
import { onToday } from './bus.ts';
import { SAMPLE_DAY, taskState, useTodayModel } from './model.ts';

export function TodayScreen({ day: routeDay }: { day?: number }) {
  const hub = useHub();
  const m = useTodayModel(hub);
  if (hub.mode !== 'public' && hub.ready && routeDay === undefined) {
    if (hub.status === 'before') return <BeforeStart m={m} />;
    if (hub.status === 'after') return <Finish m={m} />;
  }
  const valid = routeDay !== undefined && Number.isInteger(routeDay) && routeDay >= 1 && routeDay <= hub.plan.days;
  const day = valid ? routeDay! : hub.mode === 'public' ? Math.min(SAMPLE_DAY, hub.plan.days) : hub.today;
  return <DayView day={day} m={m} />;
}

function DayView({ day, m }: { day: number; m: ReturnType<typeof useTodayModel> }) {
  const hub = useHub();
  const { plan, today, status, mode, actions } = hub;
  const tasks = plan.tasksByDay[day] ?? [];
  const isToday = day === today && status === 'during' && mode !== 'public';
  const neutral = plan.isRestDay(day) || plan.isRaceDay(day);
  const [focus, setFocus] = useState<{ task: Task; key: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const capture = useRef<CaptureHandle>(null);

  // Blocks in order: carried-over first (today only), then the day's own.
  const carry = isToday ? m.carry.map((c) => plan.tasksByDay[c.day].find((t) => t.id === c.id)!).filter(Boolean) : [];
  const open = (t: Task) => taskState(hub.get('task', t.id)) === 'open';
  const now = tasks.find(open);
  const later = tasks.filter((t) => t !== now);
  const all = [...carry, ...tasks];
  const nextAfter = (t: Task) => all.find((x) => x.id !== t.id && open(x) && x.kind !== 'capture');

  const startFocus = (t: Task) => actions.requireWorkspace(() => setFocus({ task: t, key: Date.now() }));

  // Resume a focus session saved before a reload, and take commands from the palette.
  useEffect(() => {
    if (mode === 'public' || !hub.ready) return;
    const s = savedFocus();
    if (s && !focus) {
      const t = plan.tasksByDay.flat().find((x) => x.id === s.taskId);
      if (t && s.day === day) setFocus({ task: t, key: Date.now() });
    }
  }, [hub.ready, mode]);
  useEffect(() => onToday((c) => {
    if (c.type === 'focus') {
      const t = c.taskId ? plan.tasksByDay.flat().find((x) => x.id === c.taskId) : now ?? carry.find(open);
      if (t) startFocus(t);
    } else if (c.type === 'catchup') setSheet(true);
    else if (c.type === 'note') capture.current?.focus();
  }));

  // Keyboard.
  const go = (d: number) => actions.navigate({ name: 'today', day: Math.max(1, Math.min(plan.days, d)) }, { scroll: false });
  useShortcut('[', () => day > 1 && go(day - 1));
  useShortcut(']', () => day < plan.days && go(day + 1));
  useShortcut('.', () => actions.navigate({ name: 'today' }), { enabled: mode !== 'public' });
  const selected = all.find((t) => t.id === sel) ?? now ?? all[0];
  const move = (dir: number) => {
    if (!all.length) return;
    const i = Math.max(0, all.findIndex((t) => t.id === selected?.id));
    const t = all[(i + dir + all.length) % all.length];
    setSel(t.id);
    document.querySelector<HTMLElement>(`[data-task="${t.id}"]`)?.scrollIntoView({ block: 'nearest' });
  };
  useShortcut('j', () => move(1), { enabled: all.length > 0 });
  useShortcut('k', () => move(-1), { enabled: all.length > 0 });
  useShortcut('x', () => selected && tickBlock(hub, selected, !hub.isOn('task', selected.id), day), { enabled: !!selected });
  useShortcut('f', () => { const t = sel ? selected : now ?? carry.find(open); if (t) startFocus(t); }, { enabled: all.length > 0 });
  useShortcut('s', () => selected && open(selected) && skipBlock(hub, selected), { enabled: !!selected });
  useShortcut('n', () => capture.current?.focus());

  useEffect(() => { setSel(null); }, [day]);

  const showBanner = isToday && hub.ready && !dismissed && !catchupDismissed(m.todayKey) && (m.pace.status === 'behind' || m.shift > 0);
  const catchupToday = hub.get('plan', `catchup.${toIso(plan.dateOf(day))}`);

  return (
    <div className={`today ${mode === 'public' ? 'is-sample' : ''}`}>
      {mode === 'public' && (
        <aside className="today-sample" aria-label="Sample day">
          <Icon name="sparkles" size={18} />
          <p><strong>A sample day from the plan.</strong> Tick a block or start a timer to try it: no account needed, progress stays in this browser.</p>
          <Button variant="primary" size="sm" onClick={() => actions.startDemo({ onboarding: true, then: () => actions.navigate({ name: 'today', day }) })}>Try this day</Button>
        </aside>
      )}

      <DayHeader day={day} m={mode === 'public' ? null : m} onCatchUp={() => setSheet(true)} />

      {showBanner && <CatchUpBanner m={m} onOpen={() => setSheet(true)} onDismiss={() => { dismissCatchup(m.todayKey); setDismissed(true); }} />}

      <div className="today-grid">
        <div className="today-main">
          {neutral && plan.race && <NeutralDay day={day} m={m} />}
          {!!catchupToday && <CatchupDayList day={day} />}

          {carry.length > 0 && (
            <section className="today-sec" aria-labelledby="carry-h">
              <div className="today-sec-head">
                <h2 id="carry-h" className="today-h2">Carried over</h2>
                <span className="num muted">{carry.length}</span>
                {m.pace.behind > carry.length && (
                  <button type="button" className="link-btn today-sec-link" onClick={() => setSheet(true)}>+{m.pace.behind - carry.length} more · options</button>
                )}
              </div>
              <ul className="list-plain today-rows">
                {carry.map((t) => <BlockRow key={t.id} t={t} day={day} onFocus={startFocus} carried selected={sel === t.id} onSelect={() => setSel(t.id)} />)}
              </ul>
            </section>
          )}

          {tasks.length > 0 && (now ? <NowBlock key={now.id} t={now} day={day} onFocus={startFocus} /> : <DayComplete day={day} onNext={!isToday} />)}

          {later.length > 0 && (
            <section className="today-sec" aria-labelledby="later-h">
              <div className="today-sec-head">
                <h2 id="later-h" className="today-h2">{now ? (isToday ? 'Later today' : 'Then') : 'Blocks'}</h2>
                <span className="num muted">{later.length}</span>
              </div>
              <ul className="list-plain today-rows">
                {later.map((t) => <BlockRow key={t.id} t={t} day={day} onFocus={startFocus} selected={sel === t.id} onSelect={() => setSel(t.id)} />)}
              </ul>
            </section>
          )}

          <DayCapture ref={capture} day={day} compact={neutral} />
        </div>

        <aside className="today-side" aria-label="Day details">
          <WeekStrip day={day} />
          {mode !== 'public' && <ReviewCard m={m} day={day} />}
          <ProjectCard day={day} />
          <ThisWeek day={day} />
          {mode !== 'public' && <HoursCard m={m} day={day} />}
        </aside>
      </div>

      {mode !== 'public' && <CatchUpSheet open={sheet} onClose={() => setSheet(false)} m={m} />}
      {focus && (
        <FocusMode key={focus.key} task={focus.task} day={day} next={nextAfter(focus.task)}
          onClose={() => setFocus(null)} onChain={(t) => setFocus({ task: t, key: Date.now() })} />
      )}
    </div>
  );
}
