// Falling behind: backlog, pace, carry-over picks, catch-up day fill, and start-date shift suggestion.
// Pure; inputs are plan days (1..N) and a done/skipped lookup, so task ids `d{day}-{i}` never change.

export type T = { id: string; kind: 'learn' | 'build' | 'interview' | 'capture'; min: number };
export type CatchupIn = {
  tasksByDay: T[][]; // index 0 unused, as in plan.ts
  today: number; // plan day
  resolved: (id: string) => boolean; // done or skipped
  touched: (day: number) => boolean; // any active event that calendar day (activity.ts)
  neutral: (day: number) => boolean; // rest or race
};
const PRIORITY: Record<T['kind'], number> = { build: 0, learn: 1, interview: 2, capture: 3 };

export function backlog({ tasksByDay, today, resolved, neutral }: CatchupIn) {
  const out: (T & { day: number })[] = [];
  for (let d = 1; d < today; d++) {
    if (neutral(d)) continue;
    // Capture blocks are perishable: yesterday's capture is not worth doing today.
    for (const t of tasksByDay[d]) if (t.kind !== 'capture' && !resolved(t.id)) out.push({ ...t, day: d });
  }
  return out;
}

export function pace(i: CatchupIn) {
  let expected = 0, done = 0;
  for (let d = 1; d < i.today; d++) for (const t of i.tasksByDay[d]) { expected++; if (i.resolved(t.id)) done++; }
  const missedMin = backlog(i).reduce((a, t) => a + t.min, 0);
  const status = missedMin === 0 ? 'on-track' : missedMin <= 120 ? 'slightly-behind' : 'behind';
  return { expected, done, behind: expected - done, missedMin, status } as const;
}

/** Up to `max` backlog tasks to show on Today, oldest first, within `budgetMin`. */
export function carryOver(i: CatchupIn, max = 2, budgetMin = 90) {
  const out: (T & { day: number })[] = [];
  let used = 0;
  for (const t of backlog(i)) {
    if (out.length >= max) break;
    if (used + t.min > budgetMin) continue;
    out.push(t); used += t.min;
  }
  return out;
}

/** A catch-up day's list: build first (it feeds checkpoints), then learn, then interview; oldest first in each. */
export function catchupDay(i: CatchupIn, budgetMin = 180) {
  const sorted = backlog(i).sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || a.day - b.day);
  const out: typeof sorted = [];
  let used = 0;
  for (const t of sorted) if (used + t.min <= budgetMin) { out.push(t); used += t.min; }
  return { tasks: out, minutes: used, left: sorted.length - out.length };
}

/**
 * Suggest moving the start date by the run of untouched plan days that ends yesterday.
 * Not offered when the race is on and still ahead (the race date is fixed), or past the shift cap.
 */
export function suggestShift(i: CatchupIn & { raceAhead: boolean; shiftedSoFar: number; cap?: number }) {
  const cap = i.cap ?? 14;
  if (i.raceAhead) return 0;
  let n = 0;
  for (let d = i.today - 1; d >= 1; d--) {
    if (i.neutral(d)) continue;
    if (i.touched(d)) break;
    n++;
  }
  return n < 2 ? 0 : Math.min(n, 7, Math.max(0, cap - i.shiftedSoFar));
}

/**
 * Pace in plan days for the header chip ("2 days behind"): backlog minutes over a typical day's
 * non-capture minutes, rounded, at least 1 when anything is missed.
 */
export function daysBehind(missedMin: number, perDayMin = 105) {
  if (missedMin <= 0) return 0;
  return Math.max(1, Math.round(missedMin / Math.max(1, perDayMin)));
}

/** The last plan day before today with any activity (for "last active Thu"), or 0. Neutral days are passed over. */
export function lastTouched(i: CatchupIn) {
  for (let d = i.today - 1; d >= 1; d--) if (!i.neutral(d) && i.touched(d)) return d;
  return 0;
}

/** Which plan option to pre-select: few missed days → catch up; a longer gap → shift (when allowed). */
export function recommend(i: CatchupIn & { shift: number }): 'carry' | 'catchup' | 'shift' {
  if (i.shift >= 4) return 'shift';
  const p = pace(i);
  return p.status === 'behind' ? 'catchup' : 'carry';
}
