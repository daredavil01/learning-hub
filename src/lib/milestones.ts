// Milestones: which are achieved now (pure), so the app can celebrate the ones not yet recorded as `milestone:{id}`.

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
