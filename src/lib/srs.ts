// Spaced repetition: FSRS-4.5 scheduler with the published default weights, day-granular, no optimizer.
// Pure: no Date.now(), no storage. Dates are local YYYY-MM-DD day keys (see activity.ts dayKey).

export type Grade = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy
export type CardState = {
  s: number; // stability in days: the interval at which recall probability falls to 90 %
  d: number; // difficulty 1..10
  due: string; // YYYY-MM-DD
  last: string; // YYYY-MM-DD of the last review
  first: string; // YYYY-MM-DD of the first review (daily new-card limit)
  reps: number;
  lapses: number;
  at: string; // ISO time of the last review
  h: [string, Grade][]; // review history (ISO, grade), newest last, capped at HISTORY_CAP
};

// FSRS-4.5 defaults (fsrs4anki). w[0..3] initial stability per grade.
export const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461,
  2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755] as const;
export const DECAY = -0.5;
export const FACTOR = 19 / 81; // makes R(S, S) = 0.9
export const HISTORY_CAP = 32;
export type SrsOptions = { retention?: number; maxInterval?: number };
const DEFAULTS = { retention: 0.9, maxInterval: 120 };

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round2 = (x: number) => Math.round(x * 100) / 100;
const MS = 86_400_000;
const utc = (key: string) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / MS);
export const addDays = (key: string, n: number) => new Date(utc(key) + n * MS).toISOString().slice(0, 10);

/** Probability of recall after t days at stability s. */
export const retrievability = (t: number, s: number) => Math.pow(1 + FACTOR * (t / s), DECAY);
/** Days until recall probability falls to r. */
export const intervalFor = (s: number, r = 0.9) => (s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);

const initD = (g: Grade) => W[4] - (g - 3) * W[5];
const nextD = (d: number, g: Grade) => clamp(W[7] * initD(4) + (1 - W[7]) * (d - W[6] * (g - 3)), 1, 10);
const recallS = (d: number, s: number, r: number, g: Grade) =>
  s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1)
    * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
const forgetS = (d: number, s: number, r: number) =>
  Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));

/** Apply one review. `prev` undefined means a new card. `today` is the learner's day key, `at` the ISO time. */
export function review(prev: CardState | undefined, g: Grade, today: string, at: string, opt: SrsOptions = {}): CardState {
  const { retention, maxInterval } = { ...DEFAULTS, ...opt };
  let s: number, d: number, lapses = prev?.lapses ?? 0;
  if (!prev) {
    s = W[g - 1];
    d = clamp(initD(g), 1, 10);
  } else {
    const t = Math.max(0, daysBetween(prev.last, today));
    const r = retrievability(t, prev.s);
    d = nextD(prev.d, g);
    if (g === 1) { s = forgetS(prev.d, prev.s, r); lapses++; } else s = recallS(prev.d, prev.s, r, g);
  }
  s = Math.max(0.1, s);
  // Again: see it again today (end of session). Otherwise at least tomorrow.
  const ivl = g === 1 ? 0 : clamp(Math.round(intervalFor(s, retention)), 1, maxInterval);
  const h = [...(prev?.h ?? []), [at, g] as [string, Grade]].slice(-HISTORY_CAP);
  return { s: round2(s), d: round2(d), due: addDays(today, ivl), last: today, first: prev?.first ?? today, reps: (prev?.reps ?? 0) + 1, lapses, at, h };
}

/** What each button would schedule, for labels like "Good · 4d". */
export function preview(prev: CardState | undefined, today: string, opt: SrsOptions = {}) {
  return ([1, 2, 3, 4] as Grade[]).map((g) => daysBetween(today, review(prev, g, today, '', opt).due));
}

export type QueueCard = { id: string; state?: CardState; unlocked: boolean; order: number };
export type QueueOptions = { newPerDay?: number; maxReviews?: number };
/**
 * Today's session: due cards (most forgotten first), then new unlocked cards up to the daily new limit.
 * `newToday` = cards whose first review was today (so the limit holds across sessions and devices).
 */
export function buildQueue(cards: QueueCard[], today: string, o: QueueOptions = {}) {
  const newPerDay = o.newPerDay ?? 5, maxReviews = o.maxReviews ?? 50;
  const due = cards
    .filter((c) => c.state && c.state.due <= today)
    .map((c) => ({ c, r: retrievability(Math.max(0, daysBetween(c.state!.last, today)), c.state!.s) }))
    .sort((a, b) => a.r - b.r || a.c.order - b.c.order)
    .slice(0, maxReviews)
    .map((x) => x.c.id);
  const newToday = cards.filter((c) => c.state?.first === today).length;
  const fresh = cards
    .filter((c) => !c.state && c.unlocked)
    .sort((a, b) => a.order - b.order)
    .slice(0, Math.max(0, newPerDay - newToday))
    .map((c) => c.id);
  return { due, fresh, all: [...due, ...fresh] };
}
/** Mastery bucket for the concept map and dashboard. */
export const mastery = (st: CardState | undefined, today: string) =>
  !st ? 'new' : st.s >= 21 ? 'mastered' : st.due < today ? 'overdue' : 'learning';

/** Legacy flashcard rating ('again' | 'good' | 'easy') → a first review, so old progress is not lost. */
export function fromLegacy(rating: unknown, today: string, at: string): CardState | undefined {
  const g = ({ again: 1, good: 3, easy: 4 } as Record<string, Grade>)[String(rating)];
  return g ? review(undefined, g, today, at) : undefined;
}
