// Weekly self-check scoring. Items come from roadmap.yaml `quizzes`; attempts are append-only progress rows.

export type QuizItem =
  | { id: string; type: 'single'; q: string; options: string[]; answer: number; why?: string }
  | { id: string; type: 'multi'; q: string; options: string[]; answer: number[]; why?: string }
  | { id: string; type: 'recall'; q: string; points: string[] }; // free recall, self-graded
export type SelfGrade = 0 | 0.5 | 1; // Missed, Partly, Got it
export type Answer = { pick?: number[]; self?: SelfGrade; text?: string };
export type Attempt = { at: string; mode: 'full' | 'retry'; items: string[]; answers: Record<string, Answer>; score: number; max: number };
export const PASS = 0.7;

export function scoreItem(item: QuizItem, a: Answer | undefined): number {
  if (!a) return 0;
  if (item.type === 'recall') return a.self ?? 0;
  const pick = new Set(a.pick ?? []);
  if (item.type === 'single') return pick.size === 1 && pick.has(item.answer) ? 1 : 0;
  // multi: +1/k per correct pick, −1/k per wrong pick, floored at 0 (k = number of correct options).
  const right = new Set(item.answer);
  let s = 0;
  for (const p of pick) s += right.has(p) ? 1 : -1;
  return Math.max(0, Math.round((s / right.size) * 100) / 100);
}

export function scoreAttempt(items: QuizItem[], answers: Record<string, Answer>) {
  const per = Object.fromEntries(items.map((i) => [i.id, scoreItem(i, answers[i.id])]));
  const score = Object.values(per).reduce((a, b) => a + b, 0);
  const max = items.length;
  return { per, score, max, pct: max ? score / max : 0, passed: max > 0 && score / max >= PASS, missed: items.filter((i) => per[i.id] < 1).map((i) => i.id) };
}

/** Quiz status for a week from its attempts: best full-attempt %, and the items still missed. */
export function quizStatus(items: QuizItem[], attempts: Attempt[]) {
  const full = attempts.filter((a) => a.mode === 'full');
  const best = full.reduce((m, a) => Math.max(m, a.max ? a.score / a.max : 0), 0);
  // An item is "known" once it scored 1 in any attempt after its last miss.
  const sorted = [...attempts].sort((a, b) => a.at.localeCompare(b.at));
  const lastResult = new Map<string, number>();
  for (const a of sorted) for (const id of a.items) lastResult.set(id, scoreItem(items.find((i) => i.id === id)!, a.answers[id]));
  const missed = items.filter((i) => lastResult.has(i.id) && lastResult.get(i.id)! < 1).map((i) => i.id);
  return { attempts: attempts.length, best, passed: best >= PASS, missed, untried: items.filter((i) => !lastResult.has(i.id)).map((i) => i.id) };
}

/** Adapter from a roadmap.yaml `quizzes` entry (kind choice | recall) to a scorable QuizItem. */
export type RoadmapQuiz =
  | { id: string; kind: 'choice'; q: string; options: string[]; answer: number; explain: string }
  | { id: string; kind: 'recall'; q: string; answer: string };
export const fromRoadmap = (q: RoadmapQuiz): QuizItem =>
  q.kind === 'choice'
    ? { id: q.id, type: 'single', q: q.q, options: q.options, answer: q.answer, why: q.explain }
    : { id: q.id, type: 'recall', q: q.q, points: [q.answer] };
