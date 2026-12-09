// Pure plan logic shared by the app and its tests: phases, dates and the task blocks for each day.
import type { Resource, Roadmap, Week } from './roadmap.ts';

export type Track = 'learn' | 'build' | 'interview';
export type Settings = { startDate: string; skipRace: boolean };
export type Task = { id: string; kind: Track | 'capture'; hours: Track; min: number; title: string; sub: string; url?: string };

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MS_PER_DAY = 86_400_000;

// Local-time date from YYYY-MM-DD, so day boundaries follow the user's clock.
export const parseDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Weeks for these settings. Skipping the race hands its days to the week before it.
export function phasesFor(weeks: Week[], skipRace: boolean): Week[] {
  if (!skipRace) return weeks;
  const out: Week[] = [];
  for (const w of weeks) {
    if (w.race) out[out.length - 1] = { ...out[out.length - 1], end: w.end };
    else out.push(w);
  }
  return out;
}

export function createPlan(data: Roadmap, settings: Settings) {
  const days = data.meta.days;
  const phases = phasesFor(data.weeks, settings.skipRace);
  const race = phases.find((w) => w.race);
  const start = parseDate(settings.startDate);

  const phaseOf = (d: number) => phases.find((p) => d >= p.start && d <= p.end)!;
  const dateOf = (d: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + d - 1);
  const dowOf = (d: number) => (dateOf(d).getDay() + 6) % 7; // Mon = 0 … Sun = 6
  const fmtD = (d: number) => {
    const x = dateOf(d);
    return `${x.getDate()} ${MON[x.getMonth()]}`;
  };
  const fmtLong = (d: number) => `${DOW[dowOf(d)]}, ${fmtD(d)}`;
  const fmtFull = (d: number) => `${fmtLong(d)} ${dateOf(d).getFullYear()}`;
  const isRestDay = (d: number) => !!race && d >= race.start && d < race.end;
  const isRaceDay = (d: number) => !!race && d === race.end;
  const label = (p: Week) => (p.number ? `Week ${p.number} · ${p.title}` : p.title);

  // Plan day for a calendar date, clamped to 1..days.
  const dayFor = (now: Date) => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const n = Math.round((today.getTime() - start.getTime()) / MS_PER_DAY) + 1;
    return Math.max(1, Math.min(days, n));
  };
  // Unclamped plan day: < 1 before the start, > days after the end. `status` names the three states.
  const dayIndex = (now: Date) => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today.getTime() - start.getTime()) / MS_PER_DAY) + 1;
  };
  const status = (now: Date): 'before' | 'during' | 'after' => {
    const n = dayIndex(now);
    return n < 1 ? 'before' : n > days ? 'after' : 'during';
  };
  const startsIn = (now: Date) => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.round((start.getTime() - today.getTime()) / MS_PER_DAY));
  };

  const mustsByWeek = new Map<string, Resource[]>();
  for (const r of data.resources) {
    if (r.priority !== 'must') continue;
    mustsByWeek.set(r.week, [...(mustsByWeek.get(r.week) ?? []), r]);
  }

  // Block templates come from `blocks` in roadmap.yaml. Ids are positional: d{day}-{index}.
  // Weekdays: one learn block from the week's Must list, build, DSA on Tue/Thu, capture.
  // Weekends and the final (un-numbered) phase: the listed blocks in order.
  const B = data.blocks;
  function tasksFor(d: number): Task[] {
    const p = phaseOf(d);
    if (p.race) return [];
    const fill = (t: string) =>
      t.replaceAll('{build}', p.build).replaceAll('{build_sub}', p.build_sub ?? '')
        .replaceAll('{interview}', p.interview).replaceAll('{dsa}', p.dsa ?? '');
    const T = (i: number, kind: Task['kind'], hours: Track, min: number, title: string, sub = ''): Task => ({
      id: `d${d}-${i}`, kind, hours, min, title: fill(title), sub: fill(sub),
    });
    const fromList = (list: typeof B.final) => list.map((b, i) =>
      T(i, b.kind, b.kind, b.min, d === p.start && b.first_day_title ? b.first_day_title : b.title, b.sub));
    if (!p.number) return fromList(B.final);
    const dow = dowOf(d);
    if (dow >= 5) return fromList(B.weekend);
    const musts = mustsByWeek.get(p.id) ?? [];
    const r = musts[dow % Math.max(1, musts.length)];
    const dsaDay = dow === 1 || dow === 3;
    const W = B.weekday;
    const out = [
      r ? { ...T(0, 'learn', 'learn', W.learn_min, r.title, r.why), url: r.url } : T(0, 'learn', 'learn', W.learn_min, p.learn),
      T(1, 'build', 'build', dsaDay ? W.build_min_dsa_day : W.build_min, p.build, p.build_sub ?? ''),
    ];
    if (dsaDay && p.dsa) out.push(T(2, 'interview', 'interview', W.dsa.min, W.dsa.title, W.dsa.sub));
    out.push(T(3, 'capture', 'learn', W.capture.min, W.capture.title, W.capture.sub));
    return out;
  }

  const tasksByDay: Task[][] = [[]];
  for (let d = 1; d <= days; d++) tasksByDay.push(tasksFor(d));

  return { days, phases, race, phaseOf, dateOf, dowOf, fmtD, fmtLong, fmtFull, isRestDay, isRaceDay, label, dayFor, dayIndex, status, startsIn, tasksByDay };
}

export type Plan = ReturnType<typeof createPlan>;

export const fmtMin = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
export const fmtH = (h: number) => `${Math.round(h * 10) / 10} h`;
export const money = (n: number) => `$${n.toFixed(2)}`;

// ── Date helpers for rescheduling (shift, new run). Pure, local-time YYYY-MM-DD. ───────────────────
/** `iso` moved by `n` calendar days. */
export const addDaysIso = (iso: string, n: number) => {
  const d = parseDate(iso);
  return toIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
/** Whole calendar days from `a` to `b` (negative when b is earlier). */
export const daysBetweenIso = (a: string, b: string) =>
  Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / MS_PER_DAY);
/** The next Monday strictly after `now` (a new week to start a plan on). */
export const nextMondayIso = (now: Date) => {
  const dow = (now.getDay() + 6) % 7; // Mon = 0
  return toIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - dow)));
};
