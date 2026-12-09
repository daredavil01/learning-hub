// Milestones: which are achieved now (pure), so the app can celebrate the ones not yet recorded as `milestone:{id}`.
import type { MilestoneCheck, Roadmap } from './roadmap.ts';
import { dsaCount, isDone } from './store.ts';

export type Size = 'big' | 'small'; // big: dialog (+ confetti); small: toast
export type Milestone = { id: string; size: Size; title: string };
export type Snapshot = {
  planDay: number; days: number;
  tasksDone: number; reviews: number; quizzesPassed: string[]; perfectQuizzes: string[];
  streakBest: number; hours: number;
  checkpointsDone: { id: string; title: string }[];
  weeksComplete: { id: string; label: string }[]; // every block resolved, >= 80 % done
  projectsShipped: { id: string; title: string }[];
  mastered: number; retros: number;
};

const ladder = (n: number, steps: number[], id: string, size: (s: number) => Size, title: (s: number) => string) =>
  steps.filter((s) => n >= s).map((s) => ({ id: `${id}-${s}`, size: size(s), title: title(s) }));

export function achieved(x: Snapshot): Milestone[] {
  const out: Milestone[] = [];
  if (x.tasksDone >= 1) out.push({ id: 'first-task', size: 'small', title: 'First block done' });
  if (x.reviews >= 1) out.push({ id: 'first-review', size: 'small', title: 'First review session' });
  out.push(...ladder(x.streakBest, [3, 7, 14, 30, 45], 'streak', (s) => (s >= 7 ? 'big' : 'small'), (s) => `${s}-day streak`));
  out.push(...ladder(x.hours, [10, 25, 50, 100, 150, 200], 'hours', (s) => (s >= 50 ? 'big' : 'small'), (s) => `${s} hours logged`));
  out.push(...ladder(x.reviews, [100, 500], 'reviews', () => 'small', (s) => `${s} reviews`));
  out.push(...ladder(x.mastered, [10, 25, 50], 'mastered', (s) => (s >= 25 ? 'big' : 'small'), (s) => `${s} concepts mastered`));
  out.push(...ladder(x.retros, [4], 'retros', () => 'small', () => 'Four weekly reviews'));
  for (const c of x.checkpointsDone) out.push({ id: `cp-${c.id}`, size: 'big', title: `Checkpoint: ${c.title}` });
  for (const w of x.weeksComplete) out.push({ id: `week-${w.id}`, size: 'big', title: `${w.label} complete` });
  for (const p of x.projectsShipped) out.push({ id: `project-${p.id}`, size: 'big', title: `${p.title} shipped` });
  for (const q of x.quizzesPassed) out.push({ id: `quiz-${q}`, size: 'small', title: 'Self-check passed' });
  for (const q of x.perfectQuizzes) out.push({ id: `quiz-${q}-perfect`, size: 'small', title: 'Perfect self-check' });
  if (x.planDay >= Math.ceil(x.days / 2)) out.push({ id: 'halfway', size: 'big', title: 'Halfway there' });
  if (x.planDay >= x.days && x.tasksDone > 0) out.push({ id: 'finish', size: 'big', title: `Day ${x.days}: plan complete` });
  return out;
}

/** New since last time. First run after the upgrade (`initialised` false) records everything silently. */
export function toCelebrate(now: Milestone[], recorded: Set<string>, initialised: boolean) {
  const fresh = now.filter((m) => !recorded.has(m.id));
  if (!initialised) return { dialog: undefined, toasts: [] as Milestone[], record: fresh };
  // One dialog at a time (the first big one); other new ones become toasts, at most three.
  const big = fresh.filter((m) => m.size === 'big');
  const toasts = [...big.slice(1), ...fresh.filter((m) => m.size === 'small')].slice(0, 3);
  return { dialog: big[0] as Milestone | undefined, toasts, record: fresh };
}

// ── Roadmap milestones (`milestones` in roadmap.yaml) ─────────────────────────────────────────────
// Each has a machine-readable `check`. Facts are derived from the progress map (see `factsFrom`).

export type Facts = {
  tasksDone: number;
  resourcesDone: (week: string) => [number, number];
  buildStepsDone: (week: string) => [number, number];
  checkpoint: (id: string) => boolean;
  streakBest: number;
  perfectQuizzes: number;
  dsaDone: number;
  flashcardsRated: [number, number];
  starsWritten: number;
};

/** Progress towards a check: [have, need]. Met when have >= need. */
export function checkProgress(c: MilestoneCheck, f: Facts): [number, number] {
  switch (c.type) {
    case 'tasks_done': return [Math.min(f.tasksDone, c.count), c.count];
    case 'resources_done': return f.resourcesDone(c.week);
    case 'build_steps_done': return f.buildStepsDone(c.week);
    case 'checkpoint': return [f.checkpoint(c.id) ? 1 : 0, 1];
    case 'streak': return [Math.min(f.streakBest, c.days), c.days];
    case 'quiz_perfect': return [Math.min(f.perfectQuizzes, c.count), c.count];
    case 'dsa_done': return [Math.min(f.dsaDone, c.count), c.count];
    case 'flashcards_rated': return f.flashcardsRated;
    case 'stars_written': return [Math.min(f.starsWritten, c.count), c.count];
    case 'all': {
      const parts = c.of.map((x) => checkProgress(x, f));
      return [parts.filter(([a, b]) => a >= b).length, parts.length];
    }
  }
}
export const checkMet = (c: MilestoneCheck, f: Facts) => {
  const [a, b] = checkProgress(c, f);
  return b > 0 && a >= b;
};

/** Achieved roadmap milestones. A first-task style milestone is small (toast); the rest are big (dialog). */
export function roadmapAchieved(list: Roadmap['milestones'], f: Facts): Milestone[] {
  return list.filter((m) => checkMet(m.check, f)).map((m) => ({
    id: m.id, title: m.title, size: m.check.type === 'tasks_done' && m.check.count < 5 ? 'small' : 'big',
  }));
}

/**
 * Roadmap milestones first; generic ladder ones (`achieved`) that repeat them are dropped: same id, or a
 * checkpoint milestone (`cp-{id}`) for a checkpoint a roadmap milestone already celebrates.
 */
export function mergeMilestones(roadmap: Milestone[], ladder: Milestone[], list: Roadmap['milestones']): Milestone[] {
  const ids = new Set(list.map((m) => m.id));
  const cps = new Set<string>();
  const walk = (c: MilestoneCheck): void => { if (c.type === 'checkpoint') cps.add(c.id); if (c.type === 'all') c.of.forEach(walk); };
  list.forEach((m) => walk(m.check));
  return [...roadmap, ...ladder.filter((m) => !ids.has(m.id) && !(m.id.startsWith('cp-') && cps.has(m.id.slice(3))))];
}

export type FactsIn = {
  data: Roadmap;
  plan: { days: number; tasksByDay: { id: string }[][]; phases: Roadmap['weeks'] };
  items: Record<string, unknown>;
  planDay: number; // unclamped plan day for today
  streakBest: number;
  hours: number;
};

const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined);

/** Everything the milestone checks need, from the progress map. Pure. */
export function factsFrom({ data, plan, items, planDay, streakBest, hours }: FactsIn): { facts: Facts; snapshot: Snapshot } {
  const on = (kind: string, id: string) => isDone(items[`${kind}:${id}`]);
  const rows = (kind: string) => Object.entries(items).filter(([k]) => k.startsWith(`${kind}:`)).map(([k, v]) => [k.slice(kind.length + 1), v] as const);

  const tasksDone = rows('task').filter(([id, v]) => /^d\d+-\d+$/.test(id) && isDone(v)).length;
  const resourcesDone = (week: string): [number, number] => {
    const rs = data.resources.filter((r) => r.week === week);
    return [rs.filter((r) => on('resource', r.id)).length, rs.length];
  };
  const buildStepsDone = (week: string): [number, number] => {
    const steps = data.weeks.find((w) => w.id === week)?.build_steps ?? [];
    return [steps.filter((_, i) => on('task', `build-${week}-${i}`)).length, steps.length];
  };

  // Quizzes: attempts `quiz:{weekId}.{id}` → { at, score, max, mode }.
  const byWeek = new Map<string, { score: number; max: number; mode?: string }[]>();
  for (const [id, v] of rows('quiz')) {
    const o = obj(v);
    const week = id.split('.')[0];
    if (!o) continue;
    byWeek.set(week, [...(byWeek.get(week) ?? []), { score: Number(o.score) || 0, max: Number(o.max) || 0, mode: o.mode as string | undefined }]);
  }
  const quizzesPassed: string[] = [], perfectQuizzes: string[] = [];
  for (const [week, list] of byWeek) {
    const full = list.filter((a) => a.mode !== 'retry' && a.max > 0);
    if (full.some((a) => a.score / a.max >= 0.7)) quizzesPassed.push(week);
    if (full.some((a) => a.score >= a.max)) perfectQuizzes.push(week);
  }

  // Cards: reviews (history entries) and mastered (stability >= 21 days).
  let reviews = 0, mastered = 0;
  const rated = new Set<string>();
  for (const [id, v] of rows('card')) {
    const o = obj(v);
    reviews += Array.isArray(o?.h) ? (o!.h as unknown[]).length : 0;
    if (Number(o?.s) >= 21) mastered++;
    if (id.startsWith('q:')) rated.add(id.slice(2));
  }
  for (const [id, v] of rows('flashcard')) if (v) rated.add(id);
  const flashcardsRated: [number, number] = [data.questions.filter((q) => rated.has(q.id)).length, data.questions.length];

  const dsaDone = rows('dsa').reduce((a, [, v]) => a + dsaCount(v), 0);
  const starsWritten = rows('star').filter(([, v]) => {
    const o = obj(v);
    return !!o && ['title', 's', 't', 'a', 'r'].some((k) => typeof o[k] === 'string' && (o[k] as string).trim());
  }).length;

  const checkpointsDone = data.checkpoints.filter((c) => on('checkpoint', c.id)).map((c) => ({ id: c.id, title: c.title }));

  // A week is complete when it is over or every block is resolved (done or skipped), and >= 80 % are done.
  const weeksComplete: Snapshot['weeksComplete'] = [];
  for (const w of plan.phases) {
    if (!w.number) continue;
    let total = 0, done = 0, resolved = 0;
    for (let d = w.start; d <= w.end; d++) for (const t of plan.tasksByDay[d] ?? []) {
      total++;
      const v = items[`task:${t.id}`];
      if (isDone(v)) done++;
      if (v) resolved++;
    }
    if (total && resolved === total && done / total >= 0.8) weeksComplete.push({ id: w.id, label: `Week ${w.number}` });
  }
  const projectsShipped = data.projects
    .filter((p) => data.deliverables.every((_, i) => on('deliverable', `${p.id}-${i}`)))
    .map((p) => ({ id: p.id, title: p.title }));

  const retros = rows('retro').length;
  const facts: Facts = {
    tasksDone, resourcesDone, buildStepsDone, checkpoint: (id) => on('checkpoint', id), streakBest,
    perfectQuizzes: perfectQuizzes.length, dsaDone, flashcardsRated, starsWritten,
  };
  const snapshot: Snapshot = {
    planDay, days: plan.days, tasksDone, reviews, quizzesPassed, perfectQuizzes, streakBest, hours,
    checkpointsDone, weeksComplete, projectsShipped, mastered, retros,
  };
  return { facts, snapshot };
}

/** Every milestone achieved now: roadmap ones plus the generic ladder, de-duplicated. */
export function allAchieved(i: FactsIn): Milestone[] {
  const { facts, snapshot } = factsFrom(i);
  return mergeMilestones(roadmapAchieved(i.data.milestones, facts), achieved(snapshot), i.data.milestones);
}
