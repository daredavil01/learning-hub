// Onboarding after "Try it free" (the shell opens it when overlay === 'onboarding'). Three steps, one
// decision each, a default always selected: start date (today / next Monday / pick, with the end and
// race dates previewed), hours per day (sets expectations only), race or no race (`skip_race`; the
// step only exists when roadmap.yaml has a race phase). Skip, Esc or ✕ = start today with defaults.
// Writes setting:start_date, hours_weekday, hours_weekend, skip_race, onboarded; then lands on /today.
// Contract with the shell: call onDone() when finished or skipped.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useHub } from '../../app/hub.tsx';
import { createPlan, parseDate, toIso } from '../../lib/plan.ts';
import { itemKey } from '../../lib/store.ts';
import { Button, DayGrid, Dialog, type DayCell } from '../../ui/index.ts';
import { fill } from '../../lib/text.ts';

type StartChoice = 'today' | 'monday' | 'pick';
const WEEKDAY_H = [{ v: 1, label: '1 h' }, { v: 2, label: '2 h' }, { v: 3, label: '3 h' }];
const WEEKEND_H = [{ v: 2, label: '2 h' }, { v: 3.5, label: '3–4 h' }, { v: 5, label: '5 h+' }];

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { data, items, actions } = useHub();
  const T = data.copy.onboarding;
  const hasRace = data.weeks.some((w) => w.race);
  const steps = hasRace ? 3 : 2;

  const today = useMemo(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }, []);
  const monday = useMemo(() => addDays(today, ((8 - today.getDay()) % 7) || 7), [today]);
  const [step, setStep] = useState(1);
  const [dir, setDir] = useState<'next' | 'back'>('next');
  const [choice, setChoice] = useState<StartChoice>('today');
  const [picked, setPicked] = useState(toIso(monday));
  const [wk, setWk] = useState(2);
  const [we, setWe] = useState(3.5);
  const [skipRace, setSkipRace] = useState(false);

  const startIso = choice === 'today' ? toIso(today) : choice === 'monday' ? toIso(monday) : /^\d{4}-\d{2}-\d{2}$/.test(picked) ? picked : toIso(today);
  const plan = useMemo(() => createPlan(data, { startDate: startIso, skipRace }), [data, startIso, skipRace]);
  const fmtDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus();
  }, [step]);

  const go = (n: number) => { setDir(n > step ? 'next' : 'back'); setStep(n); };

  const finish = () => {
    actions.setSetting('start_date', startIso);
    actions.setSetting('hours_weekday', wk);
    actions.setSetting('hours_weekend', we);
    actions.setSetting('skip_race', skipRace ? true : undefined);
    actions.setSetting('onboarded', true);
    onDone();
    actions.navigate({ name: 'today' });
    actions.toast(fill(T.done_toast, { date: fmtDate(parseDate(startIso)) }), { tone: 'success' });
  };
  const skip = () => {
    if (items[itemKey('setting', 'start_date')] === undefined) actions.setSetting('start_date', toIso(today));
    actions.setSetting('onboarded', true);
    onDone();
    actions.navigate({ name: 'today' });
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < steps) go(step + 1);
    else finish();
  };

  const questions = [T.start_q, T.hours_q, T.race_q];
  return (
    <Dialog open onClose={skip} title={T.title} hideTitle size="md" className="onb" initialFocus=".onb-step input:checked">
      <form onSubmit={submit} className="stack" noValidate>
        <div className="onb-top">
          <p className="eyebrow"><span className="hide-sm">{T.title} · </span><span className="num">Step {step} of {steps}</span></p>
          <button type="button" className="link-btn" onClick={skip}>{T.skip}</button>
        </div>
        <div className="onb-bar" style={{ '--steps': steps } as CSSProperties} aria-hidden="true">
          {Array.from({ length: steps }, (_, i) => <span key={i} className={i + 1 < step ? 'is-done' : i + 1 === step ? 'is-on' : undefined} />)}
        </div>
        <p className="visually-hidden" aria-live="polite">Step {step} of {steps}: {questions[step - 1]}</p>

        <div className="onb-step" key={step} data-dir={dir}>
          <h3 className="onb-q" ref={heading} tabIndex={-1}>{questions[step - 1]}</h3>
          {step === 1 && (
            <>
              <p className="onb-hint">{fill(T.start_hint, { days: data.meta.days })}</p>
              <fieldset className="onb-options">
                <legend className="visually-hidden">{T.start_q}</legend>
                <Option name="onb-start" checked={choice === 'today'} onChange={() => setChoice('today')} label={T.start_today} side={fmtDate(today)} />
                <Option name="onb-start" checked={choice === 'monday'} onChange={() => setChoice('monday')} label={T.start_monday} note={T.start_monday_note} side={fmtDate(monday)} />
                <Option name="onb-start" checked={choice === 'pick'} onChange={() => setChoice('pick')} label={T.start_pick} side={choice === 'pick' ? fmtDate(parseDate(startIso)) : undefined} />
                {choice === 'pick' && <PickDate value={picked} onChange={setPicked} />}
              </fieldset>
              <Preview plan={plan} race={hasRace && !skipRace} />
            </>
          )}
          {step === 2 && <Hours wk={wk} we={we} setWk={setWk} setWe={setWe} />}
          {step === 3 && hasRace && <Race skipRace={skipRace} setSkipRace={setSkipRace} startIso={startIso} />}
        </div>

        <div className="onb-foot">
          {step > 1 && <Button variant="ghost" icon="arrow-left" onClick={() => go(step - 1)}>Back</Button>}
          <div className="onb-foot-right">
            {step < steps
              ? <Button type="submit" variant="primary" iconEnd="arrow-right">Next</Button>
              : <Button type="submit" variant="signal" iconEnd="arrow-right">{T.finish}</Button>}
          </div>
        </div>
      </form>
    </Dialog>
  );
}

function Option({ name, checked, onChange, label, note, side }: { name: string; checked: boolean; onChange: () => void; label: string; note?: string; side?: string }) {
  return (
    <label className="onb-opt">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span className="onb-opt-box">
        <span className="onb-radio" aria-hidden="true" />
        <span className="onb-opt-label"><strong>{label}</strong>{note && <span>{note}</span>}</span>
        {side && <span className="onb-opt-side num">{side}</span>}
      </span>
    </label>
  );
}

function PickDate({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="onb-pick">
      <label htmlFor={id} className="hint">Day 1</label>
      <input id={id} className="input" type="date" value={value} onChange={(e) => onChange(e.target.value)} required />
    </div>
  );
}

function Preview({ plan, race }: { plan: ReturnType<typeof createPlan>; race: boolean }) {
  const cells: DayCell[] = Array.from({ length: plan.days }, (_, i) => {
    const d = i + 1;
    return { day: d, state: d === 1 ? 'today' : plan.isRestDay(d) || plan.isRaceDay(d) ? 'rest' : 'future', label: `Day ${d}: ${plan.fmtLong(d)}` };
  });
  return (
    <div className="onb-preview" aria-live="polite">
      <DayGrid cells={cells} startDow={plan.dowOf(1)} cell={10} gap={3} label={`Your ${plan.days} days, from ${plan.fmtFull(1)}`} />
      <dl>
        <dt>Day 1</dt><dd>{plan.fmtFull(1)}</dd>
        {race && plan.race && <><dt>{plan.race.short}</dt><dd>{plan.fmtLong(plan.race.end)} <span className="muted">· day {plan.race.end}</span></dd></>}
        <dt>Day {plan.days}</dt><dd>{plan.fmtFull(plan.days)}</dd>
      </dl>
    </div>
  );
}

function Hours({ wk, we, setWk, setWe }: { wk: number; we: number; setWk: (n: number) => void; setWe: (n: number) => void }) {
  const { data } = useHub();
  const T = data.copy.onboarding;
  const planTotal = data.meta.hours.learn + data.meta.hours.build + data.meta.hours.interview;
  const planWeekly = planTotal / (data.meta.days / 7);
  const weekly = wk * 5 + we * 2;
  const ratio = weekly / planWeekly;
  const msg = ratio > 1.2 ? T.fit_more : ratio >= 0.9 ? T.fit_match : ratio >= 0.6 ? T.fit_tight : T.fit_short;
  const max = Math.max(weekly, planWeekly) * 1.15;
  const style = { '--fit': `${(weekly / max) * 100}%`, '--target': `${(planWeekly / max) * 100}%` } as CSSProperties;
  return (
    <>
      <p className="onb-hint">{T.hours_hint}</p>
      <div className="onb-hours">
        <Segmented legend={T.hours_weekdays} name="onb-wk" opts={WEEKDAY_H} value={wk} onChange={setWk} />
        <Segmented legend={T.hours_weekends} name="onb-we" opts={WEEKEND_H} value={we} onChange={setWe} />
      </div>
      <div className="onb-fit" aria-live="polite">
        <p className="onb-fit-num num">≈{Math.round(weekly)}<small>h / week</small></p>
        <p>{msg}</p>
        <div className="onb-fit-meter" style={style} aria-hidden="true"><span /><i /></div>
        <p className="onb-fit-legend num"><span>You: ≈{Math.round(weekly * data.meta.days / 7)} h over {data.meta.days} days</span><span>Plan: {planTotal} h</span></p>
      </div>
    </>
  );
}

function Segmented({ legend, name, opts, value, onChange }: { legend: string; name: string; opts: { v: number; label: string }[]; value: number; onChange: (n: number) => void }) {
  return (
    <fieldset className="segmented">
      <legend className="h4">{legend}</legend>
      <div className="segmented-row">
        {opts.map((o) => (
          <label key={o.v} className="segmented-opt">
            <input type="radio" name={name} checked={value === o.v} onChange={() => onChange(o.v)} />
            <span className="num">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Race({ skipRace, setSkipRace, startIso }: { skipRace: boolean; setSkipRace: (b: boolean) => void; startIso: string }) {
  const { data } = useHub();
  const T = data.copy.onboarding;
  const race = data.weeks.find((w) => w.race)!;
  const withRace = useMemo(() => createPlan(data, { startDate: startIso, skipRace: false }), [data, startIso]);
  const before = data.weeks[data.weeks.indexOf(race) - 1];
  const dates = race.start === race.end ? withRace.fmtLong(race.start) : `${withRace.fmtLong(race.start)} – ${withRace.fmtLong(race.end)}`;
  return (
    <>
      <p className="onb-hint">{fill(T.race_hint, { from: race.start, to: race.end, event: race.event ?? race.title })}</p>
      <fieldset className="onb-options">
        <legend className="visually-hidden">{T.race_q}</legend>
        <Option name="onb-race" checked={!skipRace} onChange={() => setSkipRace(false)} label={T.race_keep} note={fill(T.race_keep_note, { dates })} />
        <Option name="onb-race" checked={skipRace} onChange={() => setSkipRace(true)} label={T.race_skip}
          note={before ? `${T.race_skip_note}: ${before.number ? `week ${before.number}` : before.title} runs to day ${race.end}` : T.race_skip_note} />
      </fieldset>
    </>
  );
}
