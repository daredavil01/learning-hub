// Progress charts. Data-viz rules (research/03): categorical = the three track hues only, magnitude = the
// heat ramp, volt only for "today". Thin bars with 4px data ends and 2px surface gaps, recessive grid,
// mono numbers, text in text colours (identity comes from the swatch beside it), a hover/focus tooltip on
// every mark and a table view.
import type { CSSProperties } from 'react';
import type { Track } from '../../lib/plan.ts';
import { TRACKS, TRACK_NAME, fmtHours, type ProgressModel } from './model.ts';

const pct = (v: number) => `${Math.max(0, Math.min(100, v * 100)).toFixed(2)}%`;

/** Hours by track against the plan's target, with an "on pace" mark. One shared scale. */
export function HoursByTrack({ m }: { m: Pick<ProgressModel, 'byTrack' | 'target' | 'expected' | 'status'> }) {
  const max = Math.max(...TRACKS.map((t) => Math.max(m.target[t], m.byTrack[t])), 1);
  const showPace = m.status === 'during';
  return (
    <div className="prog-bullets">
      {TRACKS.map((t) => {
        const v = m.byTrack[t], target = m.target[t], exp = m.expected[t];
        const label = `${TRACK_NAME[t]}: ${fmtHours(v)} of ${target} h planned${showPace ? `; on pace would be ${fmtHours(exp)}` : ''}`;
        return (
          <div key={t} className="prog-bullet" data-track={t}>
            <div className="prog-bullet-head">
              <span className="prog-key" aria-hidden="true" />
              <span className="prog-bullet-name">{TRACK_NAME[t]}</span>
              <span className="num prog-bullet-val">{fmtHours(v)}</span>
              <span className="subtle prog-bullet-of">of {target} h</span>
            </div>
            <div className="prog-bullet-bar" role="img" aria-label={label} tabIndex={0}>
              <span className="prog-bullet-target" style={{ width: pct(target / max) }} />
              <span className="prog-bullet-fill" style={{ width: pct(v / max) }} />
              {showPace && <span className="prog-bullet-pace" style={{ left: pct(exp / max) }} />}
              <span className="prog-tip" role="presentation">{label}</span>
            </div>
          </div>
        );
      })}
      {showPace && <p className="prog-legend-line subtle"><span className="prog-pace-key" aria-hidden="true" /> where you would be on pace today · grey bar = the plan's total</p>}
    </div>
  );
}

/** Hours per week: stacked columns (learn, build, interview) with each week's target as a dashed tick. */
export function HoursPerWeek({ m }: { m: Pick<ProgressModel, 'perPhase'> }) {
  const cols = m.perPhase;
  const top = Math.max(...cols.map((c) => Math.max(c.total, c.target)), 1);
  const step = top > 40 ? 20 : top > 16 ? 10 : 5;
  const max = Math.ceil(top / step) * step;
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  return (
    <figure className="prog-cols-fig">
      <div className="prog-cols" style={{ '--n': cols.length } as CSSProperties}>
        <div className="prog-cols-grid" aria-hidden="true">
          {ticks.map((t) => <span key={t} style={{ bottom: pct(t / max) }}><i className="num">{t}</i></span>)}
        </div>
        {cols.map((c) => {
          const label = c.phase.race
            ? `${c.phase.title}: rest and race`
            : `${c.phase.number ? `Week ${c.phase.number}` : c.phase.title}: ${fmtHours(c.total)} of about ${Math.round(c.target)} h (${TRACKS.map((t) => `${TRACK_NAME[t]} ${fmtHours(c.hours[t])}`).join(', ')})`;
          return (
            <div key={c.phase.id} className={`prog-col${c.future ? ' is-future' : ''}${c.phase.race ? ' is-race' : ''}`} tabIndex={0} role="img" aria-label={label}>
              <div className="prog-col-plot">
                {c.target > 0 && (c.future
                  ? <span className="prog-col-ghost" style={{ height: pct(c.target / max) }} />
                  : <span className="prog-col-target" style={{ bottom: pct(c.target / max) }} />)}
                <span className="prog-col-stack" style={{ height: pct(c.total / max) }}>
                  {TRACKS.filter((t) => c.hours[t] > 0).map((t) => (
                    <span key={t} data-track={t} style={{ flexGrow: c.hours[t] }} />
                  ))}
                </span>
                <span className="prog-tip" role="presentation">{label}</span>
              </div>
              <span className="prog-col-label num" aria-hidden="true">{c.phase.race ? 'Race' : c.phase.number ? `W${c.phase.number}` : 'End'}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="prog-legend">
        {TRACKS.map((t) => <span key={t} data-track={t}><span className="prog-key" aria-hidden="true" />{TRACK_NAME[t]}</span>)}
        <span><span className="prog-target-key" aria-hidden="true" />Weekly plan</span>
      </figcaption>
      <details className="prog-table">
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th scope="col">Week</th>{TRACKS.map((t) => <th key={t} scope="col">{TRACK_NAME[t]}</th>)}<th scope="col">Total</th><th scope="col">Plan</th></tr></thead>
          <tbody>
            {cols.map((c) => (
              <tr key={c.phase.id}>
                <th scope="row">{c.phase.number ? `Week ${c.phase.number}` : c.phase.title}</th>
                {TRACKS.map((t: Track) => <td key={t} className="num">{fmtHours(c.hours[t])}</td>)}
                <td className="num">{fmtHours(c.total)}</td>
                <td className="num">{c.target ? `${Math.round(c.target)} h` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** The heat-ramp key under the 60-day grid. Shapes and patterns, not only colour. */
export function GridLegend({ rest }: { rest: boolean }) {
  return (
    <div className="prog-gridkey" aria-hidden="true">
      <span className="prog-gridkey-ramp">Less{[0, 1, 2, 3, 4].map((l) => <span key={l} className="day" data-level={l || undefined} />)}More</span>
      <span><span className="day" data-state="today" /> Today</span>
      <span><span className="day" data-checkpoint="" data-level="2" /> Checkpoint</span>
      {rest && <span><span className="day" data-state="rest" /> Rest / race</span>}
      <span><span className="day" data-state="missed" /> Quiet day</span>
      <span><span className="day" data-state="future" /> Ahead</span>
    </div>
  );
}
