// Settings sheet: start date (start today / plan default), race days, plan history (shifts and new runs, with
// undo of the one that set the current start), time per day, display name, celebrations,
// single-key shortcuts, theme, account. Plan settings are progress rows (kind 'setting'); theme is per device.
import { useEffect, useState } from 'react';
import { toIso } from '../../lib/plan.ts';
import { supabase } from '../../lib/store.ts';
import { Button, Icon, Sheet, type IconName } from '../../ui/index.ts';
import { useHub, type Celebrate, type Theme } from '../hub.tsx';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

type ShiftRec = { from?: string; to?: string; days?: number; run?: boolean };
const WEEKDAY_H: [string, string][] = [['1', '1 h'], ['2', '2 h'], ['3', '3 h']];
const WEEKEND_H: [string, string][] = [['2', '2 h'], ['3.5', '3–4 h'], ['5', '5 h+']];

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string, IconName?][]; onChange: (v: T) => void }) {
  return (
    <fieldset className="segmented">
      <legend className="label">{label}</legend>
      <div className="segmented-row">
        {options.map(([v, text, icon]) => (
          <label key={v} className="segmented-opt">
            <input type="radio" name={label} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span>{icon && <Icon name={icon} size={16} />}{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsSheet() {
  const { data, plan, settings, mode, user, theme, now, actions, list } = useHub();
  const shifts = list<ShiftRec>('plan').filter(([id, s]) => id.startsWith('shift.') && s && s.from && s.to);
  const { hoursWeekday: wk, hoursWeekend: we } = settings;
  const [name, setName] = useState(settings.displayName);
  useEffect(() => setName(settings.displayName), [settings.displayName]);
  const race = data.weeks.find((w) => w.race);
  const wait = plan.startsIn(now);
  const workspace = mode !== 'public';

  return (
    <Sheet open onClose={() => actions.close()} title="Settings" side="right">
      <div className="stack-lg">
        <section className="stack-sm" aria-labelledby="set-plan">
          <h3 id="set-plan" className="h4">Your plan</h3>
          <div className="field">
            <label className="label" htmlFor="set-start">Start date (day 1)</label>
            <input id="set-start" className="input" type="date" value={settings.startDate} disabled={!workspace}
              onChange={(e) => ISO.test(e.target.value) && actions.setSetting('start_date', e.target.value)} />
            <span className="hint">
              {wait ? `Starts in ${wait} day${wait === 1 ? '' : 's'}` : plan.status(now) === 'after' ? 'Plan complete' : `Today is day ${plan.dayFor(now)} of ${plan.days}`} · ends {plan.fmtFull(plan.days)}
            </span>
          </div>
          <div className="row">
            <Button size="sm" onClick={() => actions.setSetting('start_date', toIso(new Date()))}>Start today</Button>
            {settings.startDate !== data.meta.start_date && (
              <Button size="sm" variant="ghost" onClick={() => actions.setSetting('start_date', undefined)}>Use plan default ({data.meta.start_date})</Button>
            )}
          </div>
          {race && (
            <label className="switch">
              <input type="checkbox" role="switch" checked={!settings.skipRace} onChange={(e) => actions.setSetting('skip_race', e.target.checked ? undefined : true)} />
              <span>Include rest and race days ({race.start}–{race.end}{race.event ? `, ${race.event}` : ''}). Off: the week before runs to day {race.end}.</span>
            </label>
          )}
          {shifts.length > 0 && (
            <details className="settings-history">
              <summary>Plan history ({shifts.length})</summary>
              <ul className="list-plain stack-sm">
                {shifts.map(([id, s]) => (
                  <li key={id} className="row-between">
                    <span>{s.run ? 'New run' : `Shifted ${s.days} day${s.days === 1 ? '' : 's'}`}: <span className="num">{s.from} → {s.to}</span></span>
                    {s.to === settings.startDate && (
                      <button type="button" className="link-btn" onClick={() => { actions.setSetting('start_date', s.from); actions.remove('plan', id); actions.toast('Start date restored.'); }}>Undo</button>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section className="stack-sm" aria-labelledby="set-time">
          <h3 id="set-time" className="h4">Time you have</h3>
          <Segmented<string> label="Weekdays" value={wk === null ? '' : String(wk)} options={WEEKDAY_H}
            onChange={(v) => actions.setSetting('hours_weekday', Number(v))} />
          <Segmented<string> label="Weekends" value={we === null ? '' : String(we)} options={WEEKEND_H}
            onChange={(v) => actions.setSetting('hours_weekend', Number(v))} />
          <span className="hint">
            {wk !== null && we !== null ? `About ${Math.round(wk * 5 + we * 2)} h a week. ` : ''}The plan expects {data.copy.weekly_hours}. This only sets expectations: every block stays in the plan.
          </span>
        </section>

        <section className="stack-sm" aria-labelledby="set-you">
          <h3 id="set-you" className="h4">You</h3>
          <div className="field">
            <label className="label" htmlFor="set-name">Display name</label>
            <input id="set-name" className="input" maxLength={60} value={name} placeholder="Shown on your share card" onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim() !== settings.displayName && actions.setSetting('display_name', name.trim() || undefined)} />
          </div>
          <Segmented<Celebrate> label="Milestone celebrations" value={settings.celebrate}
            options={[['on', 'Confetti'], ['quiet', 'Quiet'], ['off', 'Off']]}
            onChange={(v) => actions.setSetting('celebrate', v === 'on' ? undefined : v)} />
          <span className="hint">Quiet shows the badge without confetti; off shows a toast only. Reduced motion always skips confetti.</span>
        </section>

        <section className="stack-sm" aria-labelledby="set-app">
          <h3 id="set-app" className="h4">App</h3>
          <Segmented<Theme> label="Theme" value={theme} options={[['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'monitor']]} onChange={actions.setTheme} />
          <label className="switch">
            <input type="checkbox" role="switch" checked={settings.shortcuts} onChange={(e) => actions.setSetting('shortcuts', e.target.checked ? undefined : false)} />
            <span>Single-key shortcuts (C, /, ?, G then a letter). {'⌘K / Ctrl K'} always works.</span>
          </label>
          <button type="button" className="link-btn" onClick={() => actions.open('help')}>See all keyboard shortcuts</button>
        </section>

        <section className="stack-sm" aria-labelledby="set-account">
          <h3 id="set-account" className="h4">Account</h3>
          <p className="hint">
            {mode === 'user' && `Signed in as ${user?.email}. Progress syncs to your account.`}
            {mode === 'demo' && 'Demo mode: progress is saved in this browser only.'}
            {mode === 'public' && 'You are browsing the public plan.'}
          </p>
          <div className="row">
            {mode === 'demo' && supabase && <Button variant="primary" size="sm" onClick={() => actions.open('signin')}>Save to an account</Button>}
            {mode === 'public' && <Button variant="primary" size="sm" onClick={() => actions.startDemo({ onboarding: true })}>Try it free</Button>}
            {workspace && <Button size="sm" icon="log-out" onClick={actions.signOut}>{mode === 'demo' ? 'Leave the demo' : 'Sign out'}</Button>}
          </div>
        </section>
      </div>
    </Sheet>
  );
}
