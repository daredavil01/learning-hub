// Landing hero art: the 60-day grid as a live figure. Cells light up in sequence (CSS only, so the
// pre-rendered HTML animates without JS; reduced motion shows the final state). Hovering, focusing or
// clicking a day shows what it holds in the readout below: week, blocks with minutes, checkpoint.
// Cells are one tab stop (roving tabindex): arrows move by day/week, Home/End, Enter pins the day.
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { fmtMin, type Task } from '../../lib/plan.ts';
import { Icon } from '../../ui/index.ts';
import { fill } from '../../lib/text.ts';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DOW_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Deterministic "how full was this day" for the sample run (no randomness: SSR and client agree). */
const sampleLevel = (d: number, weekend: boolean) => {
  const h = (d * 2654435761) >>> 0;
  const base = weekend ? 3 : 2;
  return Math.max(1, Math.min(4, base + ((h >>> 7) % 3) - 1)) as 1 | 2 | 3 | 4;
};

export function HeroGrid({ sampleToday, hint }: { sampleToday: number; hint: string }) {
  const { data, plan } = useHub();
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState(sampleToday);
  const [focusDay, setFocusDay] = useState(sampleToday);
  const root = useRef<HTMLDivElement>(null);
  const shown = hover ?? pinned;

  const startDow = plan.dowOf(1);
  const cols = Math.ceil((startDow + plan.days) / 7);
  const cpByDay = useMemo(() => new Map(data.checkpoints.map((c) => [c.day, c])), [data.checkpoints]);
  const colOf = (d: number) => Math.floor((startDow + d - 1) / 7);
  const weekLabels = Array.from({ length: cols }, (_, c) => {
    const first = Math.max(1, c * 7 - startDow + 1);
    return plan.phaseOf(Math.min(plan.days, first)).short;
  });

  const move = (d: number) => {
    const n = Math.max(1, Math.min(plan.days, d));
    setFocusDay(n);
    setHover(n);
    root.current?.querySelector<HTMLElement>(`[data-day="${n}"]`)?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    const map: Record<string, number> = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 };
    if (e.key in map) { e.preventDefault(); move(focusDay + map[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); move(1); }
    else if (e.key === 'End') { e.preventDefault(); move(plan.days); }
  };

  const restLike = (d: number) => plan.isRestDay(d) || plan.isRaceDay(d);
  const cellLabel = (d: number) => {
    const p = plan.phaseOf(d);
    const cp = cpByDay.get(d);
    return `Day ${d}, ${DOW_FULL[plan.dowOf(d)]}, ${plan.label(p)}${cp ? '. Checkpoint' : ''}`;
  };

  const style = { '--cols': cols } as CSSProperties;
  return (
    <figure className="lg-fig" style={style}>
      <figcaption className="lg-fig-cap eyebrow">
        <span>Fig. 1</span> — {plan.days} days · {data.weeks.filter((w) => w.number).length} weeks · 3 tracks
      </figcaption>
      <div className="lg-fig-grid" onMouseLeave={() => setHover(null)}>
        <div className="lg-fig-dim lg-fig-dim-x" aria-hidden="true"><span>{cols} columns · one per week</span></div>
        <div className="lg-fig-weeks" aria-hidden="true">
          {weekLabels.map((w, i) => <span key={i} className={colOf(shown) === i ? 'is-on' : undefined}>{w}</span>)}
        </div>
        <div className="lg-fig-dow" aria-hidden="true">
          {DOW.map((d, i) => <span key={i} className={plan.dowOf(shown) === i ? 'is-on' : undefined}>{d}</span>)}
        </div>
        <div ref={root} className="daygrid lg-cells" role="group" aria-label={`The ${plan.days} days of the plan. ${hint}`} onKeyDown={onKey}
          data-active-col={colOf(shown)}>
          {Array.from({ length: startDow }, (_, i) => <span key={`pad-${i}`} className="day day-pad" aria-hidden="true" />)}
          {Array.from({ length: plan.days }, (_, i) => {
            const d = i + 1;
            const weekend = plan.dowOf(d) >= 5;
            const state = restLike(d) ? 'rest' : d === sampleToday ? 'today' : d > sampleToday ? 'future' : undefined;
            const cellStyle = { '--i': i } as CSSProperties;
            return (
              <button
                key={d}
                type="button"
                className={`day lg-cell${colOf(d) === colOf(shown) ? ' in-col' : ''}${d === shown ? ' is-shown' : ''}${d === pinned ? ' is-pinned' : ''}`}
                style={cellStyle}
                data-day={d}
                data-level={!state ? sampleLevel(d, weekend) : undefined}
                data-state={state}
                data-checkpoint={cpByDay.has(d) ? '' : undefined}
                aria-label={cellLabel(d)}
                aria-describedby={d === focusDay ? 'lg-readout' : undefined}
                aria-pressed={d === pinned}
                tabIndex={d === focusDay ? 0 : -1}
                onMouseEnter={() => setHover(d)}
                onFocus={() => { setFocusDay(d); setHover(d); }}
                onBlur={() => setHover(null)}
                onClick={() => setPinned(d)}
              />
            );
          })}
        </div>
        <div className="lg-fig-dim lg-fig-dim-y" aria-hidden="true"><span>7 days</span></div>
      </div>
      <Legend />
      <Readout day={shown} />
    </figure>
  );
}

function Legend() {
  return (
    <ul className="lg-legend" aria-label="Legend">
      <li><span className="day" data-level="3" aria-hidden="true" />Done</li>
      <li><span className="day" data-state="today" aria-hidden="true" />Today</li>
      <li><span className="day" data-state="future" aria-hidden="true" />Ahead</li>
      <li><span className="day" data-state="future" data-checkpoint="" aria-hidden="true" />Checkpoint</li>
      <li><span className="day" data-state="rest" aria-hidden="true" />Rest</li>
    </ul>
  );
}

function Readout({ day }: { day: number }) {
  const { data, plan } = useHub();
  const p = plan.phaseOf(day);
  const tasks: Task[] = plan.tasksByDay[day] ?? [];
  const cp = data.checkpoints.find((c) => c.day === day);
  const total = tasks.reduce((s, t) => s + t.min, 0);
  const event = plan.race?.event ?? '';
  const rest = plan.isRestDay(day) ? fill(data.copy.rest_day, { event }) : plan.isRaceDay(day) ? fill(data.copy.race_day, { event }) : '';
  return (
    <div className="lg-readout" id="lg-readout">
      <div className="lg-readout-head">
        <p className="lg-readout-day">
          <span className="num">Day {day}</span>
          <span className="lg-readout-dow">{DOW_FULL[plan.dowOf(day)]}</span>
          {total > 0 && <span className="lg-readout-total num">{fmtMin(total)}</span>}
        </p>
        <p className="lg-readout-week">
          <span className="lg-readout-short num">{p.short}</span> {p.title}
        </p>
      </div>
      {rest ? (
        <p className="lg-readout-rest"><Icon name="footprints" size={16} />{rest}</p>
      ) : (
        <ul className="lg-readout-tasks list-plain">
          {tasks.map((t) => (
            <li key={t.id} data-track={t.kind === 'capture' ? undefined : t.kind} className={t.kind === 'capture' ? 'is-capture' : undefined}>
              <span className="lg-dot" aria-hidden="true" />
              <span className="lg-readout-title">{t.title}</span>
              <span className="num subtle">{t.min}m</span>
            </li>
          ))}
        </ul>
      )}
      {cp && <p className="lg-readout-cp"><Icon name="flag" size={14} /> Checkpoint: {cp.title}</p>}
      <p className="lg-readout-links">
        <Link to={{ name: 'today', day }}>Open day {day}<Icon name="arrow-right" size={14} /></Link>
        <Link to={{ name: 'week', week: p.id }}>{p.number ? `Week ${p.number}` : p.short}<Icon name="arrow-right" size={14} /></Link>
      </p>
    </div>
  );
}
