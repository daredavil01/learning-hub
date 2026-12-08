// The 60-day grid: the signature element (logo, landing hero, progress heatmap, plan path).
// 7 rows (Mon–Sun) × one column per week, filled column by column like a contribution graph.
//
// <DayGrid
//   cells={plan days → { day, level: 0–4, state, checkpoint, label }}
//   startDow={plan.dowOf(1)}            Mon = 0 … Sun = 6: blank cells before day 1
//   onSelect={(day) => navigate(…)}     optional: cells become buttons (roving tabindex, arrow keys)
//   selected={17}                        optional: outlined cell
//   size="sm" | "md" | "lg"              14 / 18 / 26 px cells (or cell={px} for any size)
//   label="Your 60 days" summary="17 done, 3 partial, 4 to go"
//   weekdays                              show M T W T F S S labels
//   weekLabels={['W1', …]}               optional column labels (one per column)
// />
//
// Cell states (never colour alone: shape and pattern too):
//   level 0–4  heat ramp (one hue, lightness only) · state 'future' outlined · 'missed' hatched ·
//   'today' volt with ink ring · 'rest' dotted · checkpoint → round cell.
// Keys when interactive: ←/→ ±1 week, ↑/↓ ±1 day, Home/End first/last day, Enter/Space select.
import { useRef, useState, type CSSProperties } from 'react';

export type DayState = 'future' | 'missed' | 'today' | 'rest' | 'done';
export type DayCell = { day: number; level?: 0 | 1 | 2 | 3 | 4; state?: DayState; checkpoint?: boolean; label: string };

type Props = {
  cells: DayCell[];
  startDow?: number;
  onSelect?: (day: number) => void;
  selected?: number;
  size?: 'sm' | 'md' | 'lg';
  cell?: number;
  gap?: number;
  label: string;
  summary?: string;
  weekdays?: boolean;
  weekLabels?: string[];
  className?: string;
};

const SIZES = { sm: [14, 4], md: [18, 4], lg: [26, 6] } as const;
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DOW_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function DayGrid({ cells, startDow = 0, onSelect, selected, size = 'sm', cell, gap, label, summary, weekdays, weekLabels, className = '' }: Props) {
  const [px, gp] = [cell ?? SIZES[size][0], gap ?? SIZES[size][1]];
  const first = cells[0]?.day ?? 1;
  const today = cells.find((c) => c.state === 'today')?.day;
  const [focusDay, setFocusDay] = useState<number | undefined>(undefined);
  const active = focusDay ?? selected ?? today ?? first;
  const root = useRef<HTMLDivElement>(null);
  const cols = Math.ceil((startDow + cells.length) / 7);

  const move = (day: number) => {
    const last = cells[cells.length - 1]?.day ?? first;
    const d = Math.max(first, Math.min(last, day));
    setFocusDay(d);
    root.current?.querySelector<HTMLElement>(`[data-day="${d}"]`)?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!onSelect) return;
    const map: Record<string, number> = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 };
    if (e.key in map) { e.preventDefault(); move(active + map[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); move(first); }
    else if (e.key === 'End') { e.preventDefault(); move(cells[cells.length - 1]?.day ?? first); }
  };

  const style = { '--cell': `${px}px`, '--cell-gap': `${gp}px` } as CSSProperties;
  return (
    <figure className={`daygrid-fig daygrid-${size} ${className}`} style={style}>
      <div className="daygrid-wrap">
        {weekdays && (
          <div className="daygrid-dow" aria-hidden="true">
            {DOW.map((d, i) => <span key={i} title={DOW_FULL[i]}>{d}</span>)}
          </div>
        )}
        <div>
          {weekLabels && (
            <div className="daygrid-weeks" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${cols}, var(--cell))` }}>
              {weekLabels.slice(0, cols).map((w, i) => <span key={i}>{w}</span>)}
            </div>
          )}
          <div ref={root} className="daygrid" role="group" aria-label={label} onKeyDown={onKey}>
            {Array.from({ length: startDow }, (_, i) => <span key={`pad-${i}`} className="day day-pad" aria-hidden="true" />)}
            {cells.map((c) => {
              const common = {
                className: `day${c.day === selected ? ' is-selected' : ''}`,
                'data-day': c.day,
                'data-level': c.level || undefined,
                'data-state': c.state === 'done' ? undefined : c.state,
                'data-checkpoint': c.checkpoint ? '' : undefined,
                'aria-current': c.state === 'today' ? ('date' as const) : undefined,
              };
              return onSelect ? (
                <button key={c.day} type="button" {...common} aria-label={c.label} title={c.label}
                  tabIndex={c.day === active ? 0 : -1} onFocus={() => setFocusDay(c.day)} onClick={() => onSelect(c.day)} />
              ) : (
                <span key={c.day} {...common} role="img" aria-label={c.label} title={c.label} />
              );
            })}
          </div>
        </div>
      </div>
      {summary && <figcaption className="daygrid-cap">{summary}</figcaption>}
    </figure>
  );
}
