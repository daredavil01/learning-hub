// Derived state for Today: pace and catch-up inputs, streak, checkpoints, review queue size, hours per day.
// Everything is computed from hub state (no writes here), memoised on the item map.
import { useMemo } from 'react';
import type { Hub } from '../../app/hub.tsx';
import { addDaysIso, toIso, type Task, type Track } from '../../lib/plan.ts';
import { isDone, itemKey } from '../../lib/store.ts';
import { dayKey, dayScores, eventsFrom, streak } from '../../lib/activity.ts';
import { carryOver, daysBehind, lastTouched, pace, recommend, suggestShift, type CatchupIn } from '../../lib/catchup.ts';

export const TRACKS: Track[] = ['learn', 'build', 'interview'];
export const SAMPLE_DAY = 17; // public mode: a representative weekday (week 3) to show visitors

export type HoursEntry = { id: string; track: Track; h: number; day: number; at?: string; src?: string };
export type ShiftRec = { at: string; from: string; to: string; days: number; run?: boolean };
export type CatchupRec = { at: string; tasks: string[]; min: number };

/** Task value states. `skipped` is resolved but not done. */
export const taskState = (v: unknown): 'done' | 'skipped' | 'open' =>
  isDone(v) ? 'done' : v && typeof v === 'object' && (v as { skipped?: boolean }).skipped ? 'skipped' : 'open';

export function useTodayModel(hub: Hub) {
  const { items, plan, now, today, data } = hub;
  return useMemo(() => {
    const iso = (d: number) => toIso(plan.dateOf(d));
    const scores = dayScores(eventsFrom(items, (n) => (n >= 1 && n <= plan.days ? iso(n) : undefined)));
    const neutralDay = (d: number) => plan.isRestDay(d) || plan.isRaceDay(d);

    // Shifts: their gap dates are neutral for the streak (research/05 §7.4).
    const shifts = hub.list<ShiftRec>('plan').filter(([id]) => id.startsWith('shift.'));
    const neutralDates = new Set<string>();
    for (let d = 1; d <= plan.days; d++) if (neutralDay(d)) neutralDates.add(iso(d));
    for (const [, s] of shifts) {
      if (s.run || !s.at) continue;
      const end = dayKey(s.at);
      for (let i = 1; i <= s.days; i++) neutralDates.add(addDaysIso(end, -i));
    }
    const todayKey = dayKey(now);
    const st = streak(scores, todayKey, neutralDates);

    const resolved = (id: string) => taskState(items[itemKey('task', id)]) !== 'open';
    const input: CatchupIn = {
      tasksByDay: plan.tasksByDay,
      today,
      resolved,
      touched: (d) => (scores.get(iso(d)) ?? 0) > 0,
      neutral: neutralDay,
    };
    const raceAhead = !!plan.race && today < plan.race.end;
    const shiftedSoFar = shifts.filter(([, s]) => !s.run).reduce((a, [, s]) => a + (Number(s.days) || 0), 0);
    const shift = suggestShift({ ...input, raceAhead, shiftedSoFar });
    const shiftBlockedByRace = raceAhead && suggestShift({ ...input, raceAhead: false, shiftedSoFar }) > 0;
    const p = pace(input);
    const weekdayMin = data.blocks.weekday.learn_min + data.blocks.weekday.build_min;

    // Review queue: stored cards due today or earlier (new cards are counted by Practice).
    let due = 0;
    for (const [k, v] of Object.entries(items)) {
      if (!k.startsWith('card:')) continue;
      const d = (v as { due?: string } | null)?.due;
      if (typeof d === 'string' && d <= todayKey) due++;
    }

    const hours: HoursEntry[] = [];
    for (const [k, v] of Object.entries(items)) {
      if (!k.startsWith('hours:')) continue;
      const e = v as Partial<HoursEntry> | null;
      if (!e?.track || !TRACKS.includes(e.track)) continue;
      hours.push({ id: k.slice(6), track: e.track, h: Number(e.h) || 0, day: Number(e.day) || 0, at: e.at, src: e.src });
    }
    hours.sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));

    return {
      input,
      pace: p,
      behindDays: daysBehind(p.missedMin, weekdayMin),
      carry: carryOver(input),
      shift,
      shiftBlockedByRace,
      shiftedSoFar,
      shifts,
      lastActive: lastTouched(input),
      recommended: recommend({ ...input, shift }),
      streak: st,
      todayKey,
      due,
      hours,
      iso,
    };
  }, [items, plan, today, now, data]);
}
export type TodayModel = ReturnType<typeof useTodayModel>;

/** Next checkpoint on or after `day` that is not ticked. */
export function nextCheckpoint(hub: Hub, day: number) {
  return hub.data.checkpoints
    .filter((c) => c.day >= day && !hub.isOn('checkpoint', c.id))
    .sort((a, b) => a.day - b.day)[0];
}

/** The first open (not done, not skipped) block of a day, or undefined. */
export function nowBlock(hub: Hub, day: number): Task | undefined {
  return (hub.plan.tasksByDay[day] ?? []).find((t) => taskState(hub.get('task', t.id)) === 'open');
}

export const fmtClock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
export const fmtHours = (h: number) => {
  const m = Math.round(h * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
};
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Fill `{event}` style placeholders in roadmap copy. */
export const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
