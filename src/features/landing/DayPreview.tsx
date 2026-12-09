// "How a day feels": a sample Today screen (a real weekday or weekend day from the plan) with a Now
// block and Later blocks. Ticks are local state only: nothing is written and no sign-in prompt opens.
import { useMemo, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { fmtMin, type Task } from '../../lib/plan.ts';
import { Checkbox, Icon, Ring, TRACK_LABEL } from '../../ui/index.ts';

const DOW_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** First day in week 2 (or the first numbered week that has one) matching the predicate. */
function sampleDay(days: number, ok: (d: number) => boolean, fallback: number) {
  for (let d = 8; d <= days; d++) if (ok(d)) return d;
  for (let d = 1; d <= days; d++) if (ok(d)) return d;
  return fallback;
}

const trackOf = (t: Task) => (t.kind === 'capture' ? undefined : t.kind);
const trackName = (t: Task) => (t.kind === 'capture' ? 'Capture' : TRACK_LABEL[t.kind]);

export function DayPreview({ note }: { note: string }) {
  const { data, plan } = useHub();
  const [kind, setKind] = useState<'weekday' | 'weekend'>('weekday');
  const weekday = useMemo(() => sampleDay(plan.days, (d) => !!plan.phaseOf(d).number && plan.dowOf(d) === 1, 2), [plan]);
  const weekend = useMemo(() => sampleDay(plan.days, (d) => !!plan.phaseOf(d).number && plan.dowOf(d) === 5, 6), [plan]);
  const day = kind === 'weekday' ? weekday : weekend;
  const tasks = plan.tasksByDay[day] ?? [];
  const [done, setDone] = useState<Record<string, boolean>>({});
  const p = plan.phaseOf(day);

  const now = tasks.find((t) => !done[t.id]);
  const later = tasks.filter((t) => t !== now);
  const doneCount = tasks.filter((t) => done[t.id]).length;
  const tick = (id: string, on: boolean) => setDone((s) => ({ ...s, [id]: on }));
  const rhythm = kind === 'weekday' ? data.about.rhythm.weekdays : data.about.rhythm.weekends;

  return (
    <div className="lg-day">
      <div className="lg-day-side stack">
        <fieldset className="segmented lg-day-toggle">
          <legend className="visually-hidden">Sample day</legend>
          <div className="segmented-row">
            {(['weekday', 'weekend'] as const).map((k) => (
              <label key={k} className="segmented-opt">
                <input type="radio" name="lg-day-kind" value={k} checked={kind === k} onChange={() => { setKind(k); setDone({}); }} />
                <span>{k === 'weekday' ? data.copy.weekday_label : data.copy.weekend_label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <ol className="lg-rhythm list-plain">
          {rhythm.map((r, i) => (
            <li key={r}><span className="lg-rhythm-n num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{r}</li>
          ))}
        </ol>
        <p className="hint">{data.copy.weekly_hours}</p>
      </div>

      <div className="lg-today card card-raised" aria-label={`Sample: day ${day}`} role="region">
        <div className="lg-today-head">
          <div>
            <p className="eyebrow">Day {day} of {plan.days} · {DOW_FULL[plan.dowOf(day)]}</p>
            <p className="lg-today-week">{plan.label(p)}</p>
          </div>
          <Ring value={tasks.length ? doneCount / tasks.length : 0} size={44} label={`${doneCount} of ${tasks.length} blocks done`}>
            <span className="num">{doneCount}/{tasks.length}</span>
          </Ring>
        </div>

        {now ? (
          <div className="lg-now" data-track={trackOf(now)} key={now.id}>
            <p className="lg-now-label eyebrow">Now · {trackName(now)} · {fmtMin(now.min)}</p>
            <p className="lg-now-title">{now.title}</p>
            {now.sub && <p className="lg-now-sub">{now.sub}</p>}
            <div className="lg-now-actions">
              <span className="lg-fake-btn" aria-hidden="true"><Icon name="play" size={14} />Start focus</span>
              <Checkbox checked={false} onChange={(on) => tick(now.id, on)} label="Mark done" track={trackOf(now)} />
            </div>
          </div>
        ) : (
          <div className="lg-now lg-now-done">
            <p className="lg-now-label eyebrow">Day {day} done</p>
            <p className="lg-now-title">Every block ticked. That's the whole day.</p>
            <button type="button" className="link-btn" onClick={() => setDone({})}>Reset the sample</button>
          </div>
        )}

        {later.length > 0 && (
          <>
            <p className="eyebrow lg-later-label">Later</p>
            <ul className="lg-later list-plain">
              {later.map((t) => (
                <li key={t.id} data-track={trackOf(t)} className={done[t.id] ? 'is-done' : undefined}>
                  <Checkbox checked={!!done[t.id]} onChange={(on) => tick(t.id, on)} label={`Mark '${t.title}' done`} hideLabel track={trackOf(t)} />
                  <span className="lg-later-title">{t.title}</span>
                  <span className="lg-later-meta num">{trackName(t)} · {t.min}m</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="hint lg-today-note"><Icon name="info" size={14} />{note}</p>
      </div>
    </div>
  );
}
