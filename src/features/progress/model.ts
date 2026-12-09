// Derived progress for the Progress screens and the milestone host. Pure functions of (roadmap, plan, items,
// now), so the public page can run the same code over sample data.
import type { Roadmap } from '../../lib/roadmap.ts';
import { addDaysIso, toIso, type Plan, type Track } from '../../lib/plan.ts';
import { isDone, doneAt } from '../../lib/store.ts';
import { dayKey, eventsBetween, heatLevel, planActivity } from '../../lib/activity.ts';
import { daysBehind, pace, type CatchupIn } from '../../lib/catchup.ts';
import { checkProgress, factsFrom, mergeMilestones, roadmapAchieved, achieved, type Milestone } from '../../lib/milestones.ts';
import type { DayCell } from '../../ui/index.ts';
import type { ShareCell } from '../../lib/share.ts';

export const TRACKS: Track[] = ['learn', 'build', 'interview'];
export const TRACK_NAME: Record<Track, string> = { learn: 'Learn', build: 'Build', interview: 'Interview' };
export type Items = Record<string, unknown>;
export type HoursEntry = { id: string; track: Track; h: number; day: number; at?: string; src?: string };
export type SpendEntry = { id: string; prov: string; amt: number; note: string; day: number; at?: string };
export type Retro = {
  at: string; answers?: Record<string, string>; rating?: number; focus?: string; change?: string;
  stats?: WeekStats;
};
export type WeekStats = { blocks: [number, number]; hours: Record<Track, number>; activeDays: number; reviews: number };

const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined);
const round1 = (n: number) => Math.round(n * 10) / 10;
export const fmtHours = (h: number) => `${round1(h)} h`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function rowsOf(items: Items, kind: string): [string, unknown][] {
  const p = `${kind}:`;
  return Object.entries(items).filter(([k]) => k.startsWith(p)).map(([k, v]) => [k.slice(p.length), v]);
}

export function hoursEntries(items: Items): HoursEntry[] {
  const out: HoursEntry[] = [];
  for (const [id, v] of rowsOf(items, 'hours')) {
    const e = obj(v);
    const track = e?.track as Track;
    if (!e || !TRACKS.includes(track)) continue;
    out.push({ id, track, h: Number(e.h) || 0, day: Number(e.day) || 0, at: typeof e.at === 'string' ? e.at : undefined, src: e.src as string | undefined });
  }
  return out.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '') || b.day - a.day);
}

export function spendEntries(items: Items): SpendEntry[] {
  const out: SpendEntry[] = [];
  for (const [id, v] of rowsOf(items, 'spend')) {
    const e = obj(v);
    if (!e) continue;
    out.push({ id, prov: String(e.prov ?? 'Other'), amt: Number(e.amt) || 0, note: String(e.note ?? ''), day: Number(e.day) || 0, at: typeof e.at === 'string' ? e.at : undefined });
  }
  return out.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '') || b.day - a.day);
}

/** Neutral dates from start-date shifts (the gap a shift leaves), as Today computes them. */
function shiftGaps(items: Items): string[] {
  const out: string[] = [];
  for (const [id, v] of rowsOf(items, 'plan')) {
    const s = obj(v);
    if (!id.startsWith('shift.') || !s || s.run || typeof s.at !== 'string') continue;
    const end = dayKey(s.at);
    for (let i = 1; i <= (Number(s.days) || 0); i++) out.push(addDaysIso(end, -i));
  }
  return out;
}

export type ModelIn = { data: Roadmap; plan: Plan; items: Items; now: Date };

export function progressModel({ data, plan, items, now }: ModelIn) {
  const days = plan.days;
  const dayIndex = plan.dayIndex(now);
  const status = plan.status(now);
  const today = plan.dayFor(now);
  const iso = (d: number) => toIso(plan.dateOf(d));
  const neutralDay = (d: number) => plan.isRestDay(d) || plan.isRaceDay(d);
  const todayKey = dayKey(now);
  const neutralDays: number[] = [];
  for (let d = 1; d <= days; d++) if (neutralDay(d)) neutralDays.push(d);
  const act = planActivity(items, { days, dateOf: iso, neutralDays, neutralDates: shiftGaps(items), today: todayKey });

  // Blocks.
  const taskV = (id: string) => items[`task:${id}`];
  let blocksTotal = 0, blocksDone = 0;
  const dayDone = (d: number) => (plan.tasksByDay[d] ?? []).filter((t) => isDone(taskV(t.id))).length;
  for (let d = 1; d <= days; d++) { blocksTotal += plan.tasksByDay[d].length; blocksDone += dayDone(d); }

  // Hours.
  const hours = hoursEntries(items);
  const byTrack: Record<Track, number> = { learn: 0, build: 0, interview: 0 };
  for (const e of hours) byTrack[e.track] += e.h;
  const hoursTotal = byTrack.learn + byTrack.build + byTrack.interview;
  const target = data.meta.hours;
  const targetTotal = target.learn + target.build + target.interview;
  // Where you would be on pace: the share of plan days elapsed (today counts once it has started).
  const elapsed = status === 'before' ? 0 : status === 'after' ? 1 : Math.max(0, today - 1) / days;
  const expected: Record<Track, number> = { learn: target.learn * elapsed, build: target.build * elapsed, interview: target.interview * elapsed };

  // Hours per phase (entries carry their plan day).
  const perPhase = plan.phases.map((p) => {
    const h: Record<Track, number> = { learn: 0, build: 0, interview: 0 };
    for (const e of hours) if (e.day >= p.start && e.day <= p.end) h[e.track] += e.h;
    const span = p.end - p.start + 1;
    return { phase: p, hours: h, total: h.learn + h.build + h.interview, target: p.race ? 0 : (targetTotal * span) / days, future: status === 'before' || p.start > dayIndex };
  });

  // Pace.
  const input: CatchupIn = {
    tasksByDay: plan.tasksByDay, today: status === 'after' ? days + 1 : Math.max(1, Math.min(dayIndex, days)),
    resolved: (id) => !!taskV(id), touched: (d) => (act.scores.get(iso(d)) ?? 0) > 0, neutral: neutralDay,
  };
  const p = pace(input);
  const weekdayMin = data.blocks.weekday.learn_min + data.blocks.weekday.build_min;
  const behindDays = daysBehind(p.missedMin, weekdayMin);

  // The 60-day grid.
  const cpDays = new Map(data.checkpoints.map((c) => [c.day, c]));
  const cells: DayCell[] = [];
  const share: ShareCell[] = [];
  for (let d = 1; d <= days; d++) {
    const k = iso(d), score = act.scores.get(k) ?? 0;
    const n = plan.tasksByDay[d].length, done = dayDone(d);
    const isToday = status === 'during' && d === dayIndex;
    const future = status === 'before' || (status === 'during' && d > dayIndex);
    const rest = neutralDay(d);
    // Level: the day's activity, or how much of that day's plan got done, whichever is higher.
    const level = Math.max(heatLevel(score), n ? Math.round((done / n) * 4) : 0) as 0 | 1 | 2 | 3 | 4;
    const st = act.streak.status.get(k);
    const state: DayCell['state'] = isToday ? 'today' : future ? 'future' : rest ? 'rest' : level === 0 && st !== 'frozen' ? 'missed' : 'done';
    const cp = cpDays.get(d);
    const bits = [`Day ${d}, ${plan.fmtLong(d)}`];
    if (isToday) bits.push('today');
    if (rest) bits.push(plan.isRaceDay(d) ? 'race day' : 'rest day');
    else if (!future) bits.push(n ? `${done} of ${n} blocks` : 'no blocks', score >= 1 ? 'active' : st === 'frozen' ? 'rest token used' : score > 0 ? 'some activity' : 'nothing logged');
    if (cp) bits.push(`checkpoint: ${cp.title}${isDone(items[`checkpoint:${cp.id}`]) ? ' (done)' : ''}`);
    cells.push({ day: d, level, state, checkpoint: !!cp, label: bits.join(', ') });
    share.push({ level, state: state === 'done' ? undefined : state, checkpoint: !!cp });
  }

  // Week stats (this week vs last, retro look-back).
  /** Stats for a phase; `upTo` limits it to its first n days (to compare like with like mid-week). */
  const weekStats = (phaseId: string, upTo?: number): WeekStats | undefined => {
    const ph = plan.phases.find((x) => x.id === phaseId);
    if (!ph) return;
    const end = upTo ? Math.min(ph.end, ph.start + upTo - 1) : ph.end;
    let planned = 0, done = 0;
    for (let d = ph.start; d <= end; d++) { planned += plan.tasksByDay[d].length; done += dayDone(d); }
    const h: Record<Track, number> = { learn: 0, build: 0, interview: 0 };
    for (const e of hours) if (e.day >= ph.start && e.day <= end) h[e.track] += e.h;
    const from = iso(ph.start), to = iso(end);
    const ev = eventsBetween(act.events, from, to);
    let activeDays = 0;
    for (const [k, s] of act.scores) if (k >= from && k <= to && s >= 1) activeDays++;
    return { blocks: [done, planned], hours: h, activeDays, reviews: ev.filter((e) => e.kind === 'review').length };
  };
  const phase = plan.phaseOf(today);
  const phaseIdx = plan.phases.indexOf(phase);
  const prevPhase = phaseIdx > 0 ? plan.phases[phaseIdx - 1] : undefined;

  // Milestones.
  const fi = { data, plan, items, planDay: dayIndex, streakBest: act.streak.best, hours: hoursTotal };
  const { facts, snapshot } = factsFrom(fi);
  const recorded = new Map(rowsOf(items, 'milestone').map(([id, v]) => [id, doneAt(v)]));
  const backfilled = new Set(rowsOf(items, 'milestone').filter(([, v]) => obj(v)?.backfill).map(([id]) => id));
  const nowMet = mergeMilestones(roadmapAchieved(data.milestones, facts), achieved(snapshot), data.milestones);
  const metIds = new Set(nowMet.map((m) => m.id));
  const roadmapMilestones = data.milestones.map((m) => {
    const [have, need] = checkProgress(m.check, facts);
    const earned = recorded.has(m.id) || metIds.has(m.id);
    return { ...m, earned, at: recorded.get(m.id), backfill: backfilled.has(m.id), have, need };
  });
  const roadmapIds = new Set(data.milestones.map((m) => m.id));
  const extraEarned: (Milestone & { at?: string })[] = nowMet.filter((m) => !roadmapIds.has(m.id)).map((m) => ({ ...m, at: recorded.get(m.id) }));

  // Checkpoints.
  const checkpoints = data.checkpoints.map((c) => ({ ...c, done: isDone(items[`checkpoint:${c.id}`]), at: doneAt(items[`checkpoint:${c.id}`]) }));
  const cpDone = checkpoints.filter((c) => c.done).length;
  const nextCp = checkpoints.find((c) => !c.done && c.day >= dayIndex) ?? checkpoints.find((c) => !c.done);

  // Projects.
  const projects = data.projects.map((pr) => {
    const done = data.deliverables.filter((_, i) => isDone(items[`deliverable:${pr.id}-${i}`])).length;
    const rubric = data.rubrics.find((r) => r.project === pr.id);
    const rated = rubric ? rubric.criteria.filter((c) => obj(items[`rubric:${pr.id}.${c.id}`])?.level != null).length : 0;
    return { ...pr, done, of: data.deliverables.length, rated, criteria: rubric?.criteria.length ?? 0 };
  });

  // Retros: which numbered week is ready for its review now (last two days of the week, up to 3 days after).
  const retros = new Map(rowsOf(items, 'retro').map(([id, v]) => [id, v as Retro]));
  let retroDue: Plan['phases'][number] | undefined;
  if (status !== 'before') {
    for (const w of plan.phases) {
      if (!w.number || retros.has(w.id)) continue;
      if (dayIndex >= w.end - 1 && dayIndex <= w.end + 3) { retroDue = w; break; }
    }
  }

  // Status sentence.
  const ahead = TRACKS.map((t) => [t, byTrack[t] - expected[t]] as const).sort((a, b) => b[1] - a[1])[0];
  let sentence: string;
  if (status === 'before') sentence = `Day 1 is ${plan.fmtLong(1)}, in ${plural(plan.startsIn(now), 'day')}. Everything below fills in as you go.`;
  else if (status === 'after') sentence = `Plan complete: ${days} days, ${fmtHours(hoursTotal)} logged and ${cpDone} of ${checkpoints.length} checkpoints.`;
  else {
    const head = phase.number ? `Week ${phase.number}, day ${today}` : `${phase.title}, day ${today}`;
    const tail = ahead && ahead[1] >= 1 ? `, ${fmtHours(ahead[1])} ahead on ${TRACK_NAME[ahead[0]].toLowerCase()}` : '';
    sentence = p.status === 'on-track' ? `${head}: right on pace${tail}.`
      : tail ? `${head}: ${tail.slice(2)}, with about ${plural(behindDays, 'day')} of blocks still open.`
        : `${head}: about ${plural(behindDays, 'day')} of blocks still open. Today can fold them back in.`;
  }

  return {
    days, dayIndex, today, status, iso, todayKey, act, streak: act.streak,
    blocksTotal, blocksDone, pct: blocksTotal ? blocksDone / blocksTotal : 0,
    hours, byTrack, hoursTotal, target, targetTotal, expected, perPhase,
    pace: p, behindDays, cells, shareCells: share, weekStats, phase, prevPhase,
    facts, snapshot, roadmapMilestones, extraEarned, nowMet, recorded,
    checkpoints, cpDone, nextCp, projects, retros, retroDue, sentence,
  };
}
export type ProgressModel = ReturnType<typeof progressModel>;
