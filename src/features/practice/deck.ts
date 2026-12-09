// The review deck: every drillable card built from roadmap.yaml plus the learner's progress rows.
// Pure (no React, no Date.now()): the screens pass the learner's day key and the plan's week starts.
//
// Card ids (spec §4, research/05 §1.2): q:{questionId} · c:{conceptId} · s:{starId} · x:{weekId}.{quizItemId}
// (x cards are created when a self-check item is missed). Values are FSRS CardState rows of kind `card`.
import type { Roadmap } from '../../lib/roadmap.ts';
import { buildQueue, daysBetween, fromLegacy, mastery, preview, retrievability, type CardState, type QueueCard } from '../../lib/srs.ts';

export type CardKind = 'q' | 'c' | 's' | 'x';
export type DeckFilter = 'all' | CardKind;
export const KIND_LABEL: Record<CardKind, string> = { q: 'Interview', c: 'Concept', s: 'Story', x: 'Missed in self-check' };
export const FILTER_LABEL: Record<DeckFilter, string> = { all: 'All', q: 'Interview', c: 'Concepts', s: 'Stories', x: 'Missed' };

export type StarValue = { title?: string; tags?: string; s?: string; t?: string; a?: string; r?: string; at?: string };
export type CardBack =
  | { type: 'points'; points: string[] }
  | { type: 'concept'; definition?: string; term?: string; related: { label: string; relation: string }[] }
  | { type: 'story'; story: StarValue }
  | { type: 'choice'; options: string[]; answer: number; explain: string }
  | { type: 'recall'; answer: string };

export type DeckCard = {
  id: string;
  kind: CardKind;
  /** Week id the card belongs to (unlock + chip). */
  week?: string;
  front: string;
  /** Small line under the front (story prompt, concept track …). */
  hint?: string;
  back: CardBack;
  state?: CardState;
  /** State derived from a v0 `flashcard` rating, not yet written as a card row. */
  legacy?: boolean;
  unlocked: boolean;
  order: number;
};

export type DeckInput = {
  data: Roadmap;
  items: Record<string, unknown>;
  /** Learner day key (YYYY-MM-DD, 4 am rollover). */
  today: string;
  /** Current plan day, clamped 1..days. */
  planDay: number;
  /** Start day of each week id under the current plan (race week may be skipped). */
  weekStart: (weekId: string) => number | undefined;
  /** Stable date for legacy flashcard ratings (plan start, or today if later). */
  legacyDate: string;
};

const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
export const isCardState = (v: unknown): v is CardState => {
  const o = obj(v);
  return !!o && typeof o.s === 'number' && typeof o.d === 'number' && typeof o.due === 'string' && typeof o.last === 'string';
};
const STAR_KEYS = ['title', 'tags', 's', 't', 'a', 'r'] as const;
/** A star row counts as written when any field has text. Samples never count. */
export const starOf = (v: unknown): StarValue | undefined => {
  const o = obj(v);
  if (!o) return undefined;
  return STAR_KEYS.some((k) => typeof o[k] === 'string' && (o[k] as string).trim()) ? (o as StarValue) : undefined;
};

export function buildDeck({ data, items, today, planDay, weekStart, legacyDate }: DeckInput): DeckCard[] {
  const weekIdx = new Map(data.weeks.map((w, i) => [w.id, i]));
  const open = (week: string | undefined) => {
    if (!week) return true;
    const s = weekStart(week) ?? data.weeks.find((w) => w.id === week)?.start;
    return s === undefined || s <= planDay;
  };
  const stateOf = (id: string) => { const v = items[`card:${id}`]; return isCardState(v) ? v : undefined; };
  const out: DeckCard[] = [];

  // Concepts first within a week (taught that week), ordered by week.
  const glossary = new Map(data.glossary.map((g) => [g.id, g]));
  const nodes = data.concepts?.nodes ?? [];
  const labelOf = new Map(nodes.map((n) => [n.id, n.label]));
  nodes.forEach((n, i) => {
    const id = `c:${n.id}`;
    const g = n.glossary ? glossary.get(n.glossary) : undefined;
    const related = (data.concepts?.edges ?? [])
      .filter((e) => e.from === n.id || e.to === n.id)
      .slice(0, 4)
      .map((e) => (e.from === n.id ? { label: labelOf.get(e.to) ?? e.to, relation: e.relation } : { label: labelOf.get(e.from) ?? e.from, relation: `${e.relation} (from)` }));
    out.push({
      id, kind: 'c', week: n.week, front: `Explain: ${n.label}`, hint: 'In two sentences, then an example.',
      back: { type: 'concept', definition: g?.definition, term: g?.term, related },
      state: stateOf(id), unlocked: open(n.week), order: (weekIdx.get(n.week) ?? 0) * 1000 + i,
    });
  });

  // Interview questions. An optional `week` on the question delays it (requested in docs/redesign/requests/practice.md);
  // without one it is open from day 1 and sorts after the concepts of the weeks already started.
  data.questions.forEach((q, i) => {
    const id = `q:${q.id}`;
    const week = (q as { week?: string }).week;
    let state = stateOf(id), legacy = false;
    if (!state) {
      const rating = items[`flashcard:${q.id}`];
      const seeded = rating === undefined ? undefined : fromLegacy(rating, legacyDate, `${legacyDate}T12:00:00.000Z`);
      if (seeded) { state = seeded; legacy = true; }
    }
    out.push({
      id, kind: 'q', week, front: q.q, hint: 'Answer out loud first.', back: { type: 'points', points: q.points },
      state, legacy, unlocked: open(week), order: week ? (weekIdx.get(week) ?? 0) * 1000 + 500 + i : 100_000 + i,
    });
  });

  // Stories: drillable once written (samples are not yours yet).
  data.stars.forEach((s, i) => {
    const story = starOf(items[`star:${s.id}`]);
    if (!story) return;
    const id = `s:${s.id}`;
    out.push({
      id, kind: 's', front: s.prompt, hint: story.title ? `Your story: ${story.title}` : 'Tell it in STAR order, with the number.',
      back: { type: 'story', story }, state: stateOf(id), unlocked: true, order: 50_000 + i,
    });
  });

  // Missed self-check items: only exist once a card row was written.
  const quizzes = new Map(data.quizzes.map((q) => [q.id, q]));
  for (const [k, v] of Object.entries(items)) {
    if (!k.startsWith('card:x:') || !isCardState(v)) continue;
    const id = k.slice(5);
    const item = quizzes.get(id.slice(2).split('.').slice(1).join('.'));
    if (!item) continue; // content removed: keep the row, skip the card
    out.push({
      id, kind: 'x', week: item.week, front: item.q,
      back: item.kind === 'choice' ? { type: 'choice', options: item.options, answer: item.answer, explain: item.explain } : { type: 'recall', answer: item.answer },
      state: v, unlocked: true, order: 200_000 + out.length,
    });
  }
  return out;
}

export const filterDeck = (deck: DeckCard[], f: DeckFilter) => (f === 'all' ? deck : deck.filter((c) => c.kind === f));

export type DeckSummary = {
  due: string[]; fresh: string[]; queue: string[];
  /** New cards unlocked but held back by the daily limit. */
  waiting: number;
  locked: number;
  mastery: { new: number; learning: number; mastered: number; overdue: number };
  /** Earliest future due date and how many cards fall on it (for "All caught up"). */
  next?: { date: string; count: number };
  /** Cards reviewed today (first or repeat). */
  reviewedToday: number;
};

export function summarize(deck: DeckCard[], today: string, newPerDay = 5): DeckSummary {
  const qc: QueueCard[] = deck.map((c) => ({ id: c.id, state: c.state, unlocked: c.unlocked, order: c.order }));
  const q = buildQueue(qc, today, { newPerDay });
  const m = { new: 0, learning: 0, mastered: 0, overdue: 0 };
  for (const c of deck) if (c.unlocked || c.state) m[mastery(c.state, today) as keyof typeof m]++;
  let next: DeckSummary['next'];
  for (const c of deck) {
    const d = c.state?.due;
    if (!d || d <= today) continue;
    if (!next || d < next.date) next = { date: d, count: 1 };
    else if (d === next.date) next.count++;
  }
  const unlockedNew = deck.filter((c) => !c.state && c.unlocked).length;
  return {
    due: q.due, fresh: q.fresh, queue: q.all, waiting: unlockedNew - q.fresh.length,
    locked: deck.filter((c) => !c.unlocked && !c.state).length, mastery: m, next,
    reviewedToday: deck.filter((c) => !c.legacy && c.state?.last === today).length,
  };
}

/** "Review ahead": cards not yet due, most forgotten first. */
export function aheadQueue(deck: DeckCard[], today: string, n = 10): string[] {
  return deck
    .filter((c) => c.state && c.state.due > today)
    .map((c) => ({ id: c.id, r: retrievability(Math.max(0, daysBetween(c.state!.last, today)), c.state!.s) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, n)
    .map((x) => x.id);
}

/** Extra new cards beyond today's limit ("Learn 5 more"). */
export const moreNew = (deck: DeckCard[], n = 5) =>
  deck.filter((c) => !c.state && c.unlocked).sort((a, b) => a.order - b.order).slice(0, n).map((c) => c.id);

/** Button label for an interval in days: now, 1d, 4d, 2w, 3mo. */
export function fmtInterval(days: number): string {
  if (days <= 0) return 'now';
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.round(days / 7)}w`;
  return `${Math.round(days / 30)}mo`;
}
export const previewLabels = (state: CardState | undefined, today: string) => preview(state, today).map(fmtInterval);

/** Consecutive learner days with at least one review, ending today (or yesterday while today is pending). */
export function reviewStreak(items: Record<string, unknown>, today: string, dayOf: (iso: string) => string) {
  const days = new Set<string>();
  for (const [k, v] of Object.entries(items)) {
    if (!k.startsWith('card:') || !isCardState(v)) continue;
    for (const [at] of v.h ?? []) if (at) days.add(dayOf(at));
  }
  const prev = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10); };
  let k = days.has(today) ? today : prev(today);
  let n = 0;
  while (days.has(k)) { n++; k = prev(k); }
  return { current: n, today: days.has(today), total: days.size };
}
