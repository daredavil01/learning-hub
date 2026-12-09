// Activity and streaks, derived only from stored progress values. Pure: callers pass `now`, the plan's
// neutral (rest/race) dates, and a fallback for legacy values that were saved without an `at` time.

export type Items = Record<string, unknown>;
export type Ev = { kind: string; w: number; at?: string; day?: string }; // `day` only for legacy fallbacks
export type DayOpts = { rolloverHour?: number; timeZone?: string };

/** Local learner day for an instant. Before `rolloverHour` (default 4 am) counts as the previous day. */
export function dayKey(at: string | Date, o: DayOpts = {}): string {
  const t = new Date(typeof at === 'string' ? Date.parse(at) : at.getTime());
  const shifted = new Date(t.getTime() - (o.rolloverHour ?? 4) * 3_600_000);
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: o.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(shifted);
}

// What counts. A day is active when its score reaches 1.
export const WEIGHT: Record<string, number> = {
  task: 1, resource: 1, checkpoint: 1, deliverable: 1, mock: 1, dsa: 1, star: 1, quiz: 1, retro: 1,
  review: 0.2, // five card reviews = one active day
};
const NOTE_MIN = 40; // characters; shorter notes count half
const ISO_AT = /^\d{4}-\d{2}-\d{2}T/;

const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined);
const atOf = (v: unknown) => { const a = obj(v)?.at; return typeof a === 'string' && ISO_AT.test(a) ? a : undefined; };

/**
 * Flatten progress items into weighted events. `legacyDay(planDay)` maps a plan day number to its date key,
 * used when an old value has no `at` (tasks `d12-0`, notes keyed by day, hours with `day`).
 */
export function eventsFrom(items: Items, legacyDay: (planDay: number) => string | undefined = () => undefined): Ev[] {
  const out: Ev[] = [];
  for (const [k, v] of Object.entries(items)) {
    const i = k.indexOf(':');
    const kind = k.slice(0, i), id = k.slice(i + 1);
    const at = atOf(v);
    const o = obj(v);
    if (kind === 'card') {
      for (const [t] of (o?.h as [string, number][] | undefined) ?? []) out.push({ kind: 'review', w: WEIGHT.review, at: t });
      continue;
    }
    if (kind === 'task' && o?.skipped) continue; // skipping is not studying
    if (kind === 'dsa' && Array.isArray(o?.log)) { // {n, at, log: [[ISO, +1 | -1], ...]}: one event per solved problem
      for (const [t, delta] of o.log as [string, number][]) if (delta > 0) out.push({ kind, w: WEIGHT.dsa, at: t });
      continue;
    }
    if (kind === 'hours') {
      const h = Number(o?.h) || 0;
      const day = at ? undefined : legacyDay(Number(o?.day));
      if (h > 0 && (at || day)) out.push({ kind, w: Math.min(1, h * 4), at, day });
      continue;
    }
    if (kind === 'note') {
      const text = typeof v === 'string' ? v : String(o?.text ?? '');
      const day = at ? undefined : legacyDay(Number(id));
      if (text.trim() && (at || day)) out.push({ kind, w: text.trim().length >= NOTE_MIN ? 1 : 0.5, at, day });
      continue;
    }
    const w = WEIGHT[kind];
    if (!w) continue; // setting, spend, milestone, plan: never activity
    if (at) out.push({ kind, w, at });
    else if (kind === 'task') {
      const m = /^d(\d+)-/.exec(id);
      const day = m ? legacyDay(Number(m[1])) : undefined;
      if (day) out.push({ kind, w, day });
    }
    // Other legacy booleans (resource: true) carry no date and are ignored for streaks.
  }
  return out;
}

export function dayScores(events: Ev[], o: DayOpts = {}): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of events) {
    const k = e.at ? dayKey(e.at, o) : e.day!;
    m.set(k, Math.round(((m.get(k) ?? 0) + e.w) * 100) / 100);
  }
  return m;
}

export type DayStatus = 'active' | 'frozen' | 'neutral' | 'missed' | 'pending';
export type StreakOpts = { freezeEvery?: number; freezeCap?: number; freezeStart?: number };
export type Streak = {
  current: number; best: number; freezes: number; todayActive: boolean; atRisk: boolean; activeDays: number;
  status: Map<string, DayStatus>;
};

const nextKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

/**
 * Walk every date from the first active day to today.
 * - active (score >= 1): +1 to the streak; every `freezeEvery` active days earns a freeze (bank capped).
 * - neutral (planned rest/race day, or a date in `neutral`): no change.
 * - missed: uses a freeze if one is banked (status frozen, streak kept but not extended), else resets to 0.
 * - today, not yet active: pending; never breaks the streak.
 */
export function streak(scores: Map<string, number>, today: string, neutral: Set<string> = new Set(), o: StreakOpts = {}): Streak {
  const every = o.freezeEvery ?? 7, cap = o.freezeCap ?? 2;
  const status = new Map<string, DayStatus>();
  const days = [...scores.keys()].filter((k) => (scores.get(k) ?? 0) >= 1 && k <= today).sort();
  let current = 0, best = 0, freezes = Math.min(cap, o.freezeStart ?? 1), earned = 0, activeDays = 0;
  if (!days.length) return { current, best, freezes, todayActive: false, atRisk: false, activeDays, status };
  for (let k = days[0]; k <= today; k = nextKey(k)) {
    const on = (scores.get(k) ?? 0) >= 1;
    if (on) {
      status.set(k, 'active');
      current++; activeDays++; earned++;
      if (earned >= every) { earned = 0; freezes = Math.min(cap, freezes + 1); }
    } else if (neutral.has(k)) status.set(k, 'neutral');
    else if (k === today) status.set(k, 'pending');
    else if (freezes > 0 && current > 0) { freezes--; status.set(k, 'frozen'); }
    else { status.set(k, 'missed'); current = 0; earned = 0; }
    best = Math.max(best, current);
  }
  const todayActive = status.get(today) === 'active';
  return { current, best, freezes, todayActive, atRisk: !todayActive && current > 0 && !neutral.has(today), activeDays, status };
}

// ── Plan-aware helpers ────────────────────────────────────────────────────────────────────────────
export type PlanActivityIn = {
  days: number;
  /** YYYY-MM-DD of a plan day (local calendar date). */
  dateOf: (planDay: number) => string;
  /** Planned rest and race days (plan day numbers): neutral for the streak. */
  neutralDays: number[];
  /** Extra neutral dates (YYYY-MM-DD), e.g. the gap left by a start-date shift. */
  neutralDates?: string[];
  /** Today's learner-day key (dayKey(now)). */
  today: string;
} & DayOpts & StreakOpts;

/** Events, day scores and the streak for a plan, in one call. */
export function planActivity(items: Items, i: PlanActivityIn) {
  const legacy = (d: number) => (Number.isInteger(d) && d >= 1 && d <= i.days ? i.dateOf(d) : undefined);
  const events = eventsFrom(items, legacy);
  const scores = dayScores(events, i);
  const neutral = new Set([...i.neutralDays.map(i.dateOf), ...(i.neutralDates ?? [])]);
  return { events, scores, streak: streak(scores, i.today, neutral, i), neutral };
}

/** Heat level 0–4 for a day score (1 = an active day). */
export const heatLevel = (score: number): 0 | 1 | 2 | 3 | 4 =>
  score <= 0 ? 0 : score < 1 ? 1 : score < 2.5 ? 2 : score < 4 ? 3 : 4;

/** Events whose day key falls in [from, to] (inclusive). */
export function eventsBetween(events: Ev[], from: string, to: string, o: DayOpts = {}) {
  return events.filter((e) => { const k = e.at ? dayKey(e.at, o) : e.day!; return k >= from && k <= to; });
}
