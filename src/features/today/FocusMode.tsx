// Focus mode: a full-screen timer for one block. Wall-clock based (a throttled background tab stays
// accurate) and saved to localStorage, so a reload resumes the session.
//   Done  → ticks the block AND logs the elapsed time to the block's track, then a one-line capture.
//   Exit  → logs the elapsed time (≥ 1 min) without ticking. Esc exits.
//   Keys: Space start/pause · D done · + adds 5 min · Esc exit.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useHub } from '../../app/hub.tsx';
import { safeGet, safeSet } from '../../app/hub.tsx';
import { Button, Icon, TRACK_LABEL } from '../../ui/index.ts';
import type { Task } from '../../lib/plan.ts';
import { BuildDetails, hasBuildDetails } from './BuildDetails.tsx';
import { fmtClock, fmtHours, plural } from './model.ts';

const KEY = 'ai60-focus';
const PRESETS = [25, 45, 60];
type Session = { taskId: string; day: number; target: number; acc: number; since: number | null };

export const savedFocus = (): Session | null => {
  try {
    const s = JSON.parse(safeGet(KEY) || 'null');
    return s && typeof s.taskId === 'string' ? s : null;
  } catch { return null; }
};
const save = (s: Session | null) => safeSet(KEY, s ? JSON.stringify(s) : null);
const defaultTarget = (min: number) => (min <= 60 ? min : 45);

type Props = {
  task: Task;
  /** Plan day the time is logged to (the viewed day; a carried-over task keeps its own id). */
  day: number;
  next?: Task;
  onClose: () => void;
  onChain: (t: Task) => void;
};

export function FocusMode({ task, day, next, onClose, onChain }: Props) {
  const hub = useHub();
  const { actions, plan, data } = hub;
  const week = plan.phaseOf(day);
  const restored = useRef(savedFocus());
  const init: Session = restored.current?.taskId === task.id ? restored.current
    : { taskId: task.id, day, target: defaultTarget(task.min), acc: 0, since: Date.now() };
  const [sess, setSess] = useState<Session>(init);
  const [, tick] = useState(0);
  const [phase, setPhase] = useState<'timer' | 'capture'>('timer');
  const [logged, setLogged] = useState(0);
  const [note, setNote] = useState('');
  const [announce, setAnnounce] = useState('');
  const [awake, setAwake] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);
  const lastMark = useRef(-1);
  const ended = useRef(false);

  const running = sess.since !== null;
  const elapsedMs = sess.acc + (sess.since ? Date.now() - sess.since : 0);
  const elapsed = elapsedMs / 1000;
  const target = sess.target * 60;
  const left = target - elapsed;
  const over = left <= 0;
  const frac = Math.min(1, elapsed / Math.max(1, target));

  useEffect(() => { if (phase === 'timer') save(sess); }, [sess, phase]);

  // Re-render twice a second while running; announce every 5 minutes and when time is up.
  useEffect(() => {
    if (!running || phase !== 'timer') return;
    const t = setInterval(() => {
      tick((n) => n + 1);
      const e = (sess.acc + Date.now() - (sess.since ?? Date.now())) / 1000;
      const l = target - e;
      const mark = l <= 0 ? -2 : Math.floor(l / 300);
      if (mark !== lastMark.current) {
        if (mark === -2) setAnnounce("Time's up. Mark the block done, or keep going.");
        else if (lastMark.current !== -1 && mark >= 0) setAnnounce(`${plural(Math.ceil(l / 60), 'minute')} left`);
        lastMark.current = mark;
      }
    }, 500);
    return () => clearInterval(t);
  }, [running, phase, sess, target]);

  // Native modal: inert page, focus trapped. Esc is "Exit" (logs time).
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const before = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal();
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    document.documentElement.classList.add('today-focus-open');
    return () => {
      document.documentElement.classList.remove('today-focus-open');
      if (d.open) d.close();
      if (before && document.contains(before)) before.focus();
    };
  }, []);
  useEffect(() => {
    if (phase === 'capture') dlg.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [phase]);
  useEffect(() => () => { lock.current?.release().catch(() => {}); }, []);

  const toggleRun = () => setSess((s) => {
    if (s.since !== null) { setAnnounce(`Paused at ${fmtClock((s.acc + Date.now() - s.since) / 1000)}`); return { ...s, acc: s.acc + Date.now() - s.since, since: null }; }
    setAnnounce('Timer running');
    return { ...s, since: Date.now() };
  });
  const setTarget = (m: number) => { setSess((s) => ({ ...s, target: m })); lastMark.current = -1; setAnnounce(`Timer set to ${m} minutes`); };

  const log = (seconds: number, done: boolean) => {
    const h = seconds / 3600;
    let id: string | null = null;
    if (seconds >= 60) id = actions.addHours(task.hours, h, { day, src: 'focus' });
    if (done && !hub.isOn('task', task.id)) actions.toggle('task', task.id, true);
    return id;
  };
  const finish = () => {
    if (ended.current) return;
    ended.current = true;
    const secs = elapsed;
    log(secs, true);
    setLogged(secs >= 60 ? secs : 0);
    save(null);
    setSess((s) => ({ ...s, acc: elapsedMs, since: null }));
    setPhase('capture');
    setAnnounce(`Block done.${secs >= 60 ? ` Logged ${fmtHours(secs / 3600)} to ${TRACK_LABEL[task.hours]}.` : ''}`);
  };
  const exit = () => {
    if (phase === 'timer' && !ended.current) {
      ended.current = true;
      const secs = elapsed;
      const id = log(secs, false);
      if (id) actions.toast(`Logged ${fmtHours(secs / 3600)} to ${TRACK_LABEL[task.hours]}`, { action: { label: 'Undo', run: () => actions.remove('hours', id) } });
    }
    if (phase === 'capture' && note.trim()) actions.appendNote(day, note.trim());
    save(null);
    onClose();
  };
  const saveNoteAnd = (then: () => void) => {
    if (note.trim()) actions.appendNote(day, note.trim());
    save(null);
    then();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (phase !== 'timer') return;
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ' && t.tagName !== 'BUTTON' && t.tagName !== 'A') { e.preventDefault(); toggleRun(); }
    else if (e.key.toLowerCase() === 'd') { e.preventDefault(); finish(); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); setTarget(sess.target + 5); }
  };

  const wakeSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const toggleAwake = async () => {
    try {
      if (lock.current) { await lock.current.release(); lock.current = null; setAwake(false); return; }
      lock.current = await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen');
      setAwake(true);
    } catch { setAwake(false); }
  };

  const daily = data.reviews?.daily ?? [];
  const ringStyle = { '--value': frac } as CSSProperties;

  return (
    <dialog ref={dlg} className="today-focus" data-track={task.hours} aria-labelledby="focus-title" onKeyDown={onKey}
      onCancel={(e) => { e.preventDefault(); exit(); }}>
      <div className="today-focus-in bg-grid">
        <header className="today-focus-top">
          <span className="chip" data-track={task.hours}>{TRACK_LABEL[task.hours]} · Day {day}</span>
          <div className="row">
            {wakeSupported && phase === 'timer' && (
              <button type="button" className="btn btn-ghost btn-sm" aria-pressed={awake} onClick={toggleAwake}>
                <Icon name={awake ? 'sun' : 'moon'} size={16} />{awake ? 'Screen stays on' : 'Keep screen on'}
              </button>
            )}
            <Button variant="secondary" size="sm" icon="x" onClick={exit} aria-keyshortcuts="Escape">{phase === 'timer' ? 'Exit' : 'Close'}</Button>
          </div>
        </header>

        {phase === 'timer' ? (
          <div className="today-focus-body">
            <div className="today-focus-what">
              <p className="eyebrow">Focus · {fmtHours(task.min / 60)} planned</p>
              <h2 id="focus-title" className="today-focus-title">{task.title}</h2>
              {task.sub && <p className="today-focus-sub">{task.sub}</p>}
              {task.url && <a className="btn btn-secondary btn-sm" href={task.url} target="_blank" rel="noopener">Open resource <Icon name="arrow-up-right" size={14} /></a>}
            </div>

            <div className={`today-focus-ring ${running ? 'is-running' : ''} ${over ? 'is-over' : ''}`}>
              <svg viewBox="0 0 36 36" aria-hidden="true" style={ringStyle}>
                <circle className="tf-track" cx="18" cy="18" r="15.9155" />
                <circle className="tf-value" cx="18" cy="18" r="15.9155" />
              </svg>
              <div className="today-focus-time">
                <span className="tf-clock num" role="timer" aria-label={over ? `Over by ${fmtClock(-left)}` : `${fmtClock(left)} left`}>
                  {over ? `+${fmtClock(-left)}` : fmtClock(left)}
                </span>
                <span className="tf-of">{over ? "Time's up" : running ? `of ${sess.target} min` : elapsed > 0 ? 'Paused' : 'Ready'}</span>
              </div>
            </div>

            <div className="today-focus-controls">
              <fieldset className="today-focus-presets" disabled={elapsed > 5 && running}>
                <legend className="visually-hidden">Timer length</legend>
                {[...new Set([...PRESETS, defaultTarget(task.min)])].sort((a, b) => a - b).map((m) => (
                  <button key={m} type="button" className="chip chip-outline chip-plain" aria-pressed={sess.target === m} onClick={() => setTarget(m)}>{m} min</button>
                ))}
                <button type="button" className="chip chip-outline chip-plain" onClick={() => setTarget(sess.target + 5)} aria-keyshortcuts="+">+5</button>
              </fieldset>
              <div className="today-focus-btns">
                <Button variant="signal" size="lg" icon={running ? 'pause' : 'play'} onClick={toggleRun} data-autofocus aria-keyshortcuts="Space">
                  {running ? 'Pause' : elapsed > 0 ? 'Resume' : 'Start'}
                </Button>
                <Button variant="primary" size="lg" icon="check" onClick={finish} aria-keyshortcuts="D">Done</Button>
              </div>
              <p className="today-focus-hint">Done ticks the block and logs {elapsed >= 60 ? fmtHours(elapsed / 3600) : 'the time'} to {TRACK_LABEL[task.hours]}. Exit keeps the time, not the tick.</p>
            </div>

            {task.kind === 'build' && hasBuildDetails(week) && (
              <details className="today-focus-steps">
                <summary>Build steps</summary>
                <BuildDetails week={week} compact />
              </details>
            )}
          </div>
        ) : (
          <div className="today-focus-body today-focus-done">
            <span className="today-focus-badge" aria-hidden="true"><Icon name="check" size={28} /></span>
            <h2 id="focus-title" className="today-focus-title">Block done</h2>
            <p className="today-focus-sub">{logged ? <>Logged <strong>{fmtHours(logged / 3600)}</strong> to {TRACK_LABEL[task.hours]} and ticked “{task.title}”.</> : <>Ticked “{task.title}”.</>}</p>
            <form className="today-focus-capture" onSubmit={(e) => { e.preventDefault(); saveNoteAnd(onClose); }}>
              <label htmlFor="focus-note" className="label">{daily[0]?.prompt ?? 'One line for your log'}</label>
              <input id="focus-note" className="input" data-autofocus value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
                placeholder="One line is enough" autoComplete="off" />
              <div className="today-focus-btns">
                {next ? (
                  <Button variant="signal" icon="play" onClick={() => saveNoteAnd(() => onChain(next))}>Next: {next.title.length > 36 ? `${next.title.slice(0, 34)}…` : next.title}</Button>
                ) : null}
                <Button type="submit" variant={next ? 'secondary' : 'primary'}>{note.trim() ? 'Save and close' : 'Back to Today'}</Button>
              </div>
            </form>
          </div>
        )}
        <p className="visually-hidden" aria-live="polite">{announce}</p>
      </div>
    </dialog>
  );
}
