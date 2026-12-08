# Learning Hub redesign: interactivity and motivation layer

Status: implementable spec, 2026-12-08. Scope approved by owner: spaced repetition, weekly self-checks, concept map, ⌘K palette, streaks, weekly reviews, milestone celebrations, share card, catch-up.

Constraints kept: static Astro site + one React island, Supabase `progress(user_id, kind, item_id, value jsonb)` with RLS, the same flat map `kind:item_id → JSON` in demo mode, `roadmap.yaml` as the only content source, ids never change, optimistic writes. No new runtime dependencies.

All pure logic below is real code, verified in the scratchpad: `node --experimental-strip-types --test src/*.test.ts` → **38 tests, 38 pass** (Node 22.23), and `tsc --strict --noEmit` clean. Files sit in `/tmp/claude-0/s/307858780634/scratchpad/interactive/src/`; each drops into `src/lib/` unchanged (the repo's `npm test` glob `src/lib/*.test.ts` picks the tests up).

| Module | Purpose | Tests |
| --- | --- | --- |
| `srs.ts` | FSRS-4.5 scheduler, due queue, legacy flashcard import | 13 |
| `activity.ts` | Events from stored values, day scores, streak with freezes | 8 |
| `quiz.ts` | Self-check scoring, retry set, quiz status | 3 |
| `fuzzy.ts` | Palette matcher + ranked search | 4 |
| `conceptmap.ts` | Layered layout by week, crossing reduction, hover set | 2 |
| `catchup.ts` | Backlog, pace, carry-over, catch-up day, shift suggestion | 5 |
| `milestones.ts` | Achieved milestones, what to celebrate | 2 |
| `share.ts` | Share-card SVG string | 1 |

---

## 0. Cross-cutting decisions

1. **Every event-like value carries `at`** (ISO 8601 with offset, from `new Date().toISOString()`). Streaks, retros, and the share card are derived from these; nothing is double-written into a separate log table.
2. **Learner day** = local date with a **4 am rollover** (`dayKey()` in `activity.ts`). Plan days (`d{n}`) and learner days are different things: plan day maps to a calendar date via `plan.dateOf`; a learner day is when the work actually happened.
3. **Readers accept both old and new shapes** (`true` and `{at}`; a string and `{text, at}`; a number and `{n, at, log}`). Writers always write the new shape. So no flag day for demo users; Supabase gets an optional one-off backfill (§8.4).
4. **New content lives in `roadmap.yaml`**: `concepts:` and `quizzes:` (schema in §8.5). Plan content stays out of components.
5. **Pure modules + thin components.** Every rule that decides something (due, streak, score, backlog, milestone) is in a pure module with tests; components only render and write.
6. **New pages**: `review` (spaced repetition), `map` (concept map + glossary), `quiz` (week self-checks), `review-week` (weekly retro). `NAV_GROUPS`: add `['Learn and build', … 'review', 'map']`, `['Plan', … 'retro']`; `NAV_TOP` becomes Today, Review, Dashboard, Plan, Resources. Routes gain an optional argument: `#/map/rag`, `#/quiz/w3`, `#/retro/w3` (`readPage` splits on `/`).

---

## 1. Spaced repetition

### 1.1 Algorithm: FSRS-4.5, fixed default weights ("FSRS-lite")

Chosen over SM-2 because SM-2's ease factor ratchets down ("ease hell") and its fixed first intervals (1 d, 6 d) are poorly suited to a 60-day window; FSRS models retrievability directly, which also gives the concept map a meaningful "mastery" signal. "Lite" = no per-user optimizer, no short-term (same-day) learning steps, day granularity.

Weights (FSRS-4.5 defaults): `w = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755]`.

Grades `G`: 1 Again, 2 Hard, 3 Good, 4 Easy. `t` = days since last review (learner days). Constants `DECAY = −0.5`, `FACTOR = 19/81`.

| Quantity | Formula |
| --- | --- |
| Retrievability | `R(t, S) = (1 + FACTOR · t / S) ^ DECAY` (so `R(S, S) = 0.9`) |
| Interval for target retention `r` | `I(r, S) = S / FACTOR · (r ^ (1/DECAY) − 1)`; `I(0.9, S) = S` |
| Initial stability | `S₀(G) = w[G−1]` → 0.49 / 1.40 / 3.71 / 13.82 days |
| Initial difficulty | `D₀(G) = w4 − (G − 3) · w5`, clamped to [1, 10] |
| Next difficulty | `D′ = w7 · D₀(4) + (1 − w7) · (D − w6 · (G − 3))`, clamped to [1, 10] |
| Stability after recall (G ≥ 2) | `S′ = S · (1 + e^w8 · (11 − D) · S^(−w9) · (e^(w10·(1−R)) − 1) · (G=2 ? w15 : 1) · (G=4 ? w16 : 1))` |
| Stability after lapse (G = 1) | `S′ = min(S, w11 · D^(−w12) · ((S + 1)^w13 − 1) · e^(w14·(1−R)))`; `lapses += 1` |
| Next due | G = 1 → today (re-shown at the end of this session). Else `today + clamp(round(I(retention, S′)), 1, maxInterval)` |

Defaults: `retention = 0.9` (setting `srs_retention`, 0.80–0.95), `maxInterval = 120` days. Note that `t = 0` gives `R = 1` so a same-day re-review leaves `S` unchanged (tested): cramming does not inflate stability.

### 1.2 Stored state per card

`card:{cardId}` → `CardState`:

```ts
{ s: 3.71, d: 5.16, due: '2026-12-12', last: '2026-12-08', first: '2026-12-08',
  reps: 1, lapses: 0, at: '2026-12-08T09:00:00.000Z', h: [['2026-12-08T09:00:00.000Z', 3]] }
```

`h` (history, newest last, capped at 32) makes activity derivable (each review is an event), and keeps the door open for fitting personal weights later. ~1 KB per card at the cap, far under the 20 KB value limit.

Card ids (all from `roadmap.yaml`, so stable):

| Card id | Source | Front | Back | Unlocks |
| --- | --- | --- | --- | --- |
| `q:{questionId}` | `questions` (12 interview prompts) | the question | `points` | optional `week` on the question, else day 1 |
| `c:{conceptId}` | `concepts` (new) | "Explain *term*" + week chip | `def`, `example`, link to its first resource | when the concept's week has started (`phaseOf(today).start ≥ week.start`) |
| `x:{weekId}.{itemId}` | `quizzes` items missed in a self-check | the quiz question | correct option(s) + `why`, or recall `points` | the moment it is missed (§3.4) |

### 1.3 Building "due today"

`buildQueue(cards, today, { newPerDay = 5, maxReviews = 50 })`:

1. **Due**: cards with state and `due ≤ today`, sorted by current retrievability ascending (most forgotten first), ties by yaml order; capped at `maxReviews`.
2. **New**: unlocked cards with no state, in yaml order (week, then file order), up to `newPerDay − (cards whose first review is today)`. The `first` field makes the limit hold across sessions and devices.
3. Session order: due first, then new. Again'd cards re-enter at the end of the session once (max 2 re-shows per card per session); if the session is closed they are simply due today.

Overdue after a break: no special handling; the queue caps at 50/day and the retrievability sort surfaces the most forgotten first. Settings: `srs_new_per_day` (0–20).

Legacy import: `flashcard:{id}` (`'again'|'good'|'easy'`) without a matching `card:q:{id}` is shown as if reviewed once (`fromLegacy`, 1/3/4) with `today` as review date; it is written as `card:q:{id}` on the next real review. The `flashcard` row is never deleted (old clients still read it).

### 1.4 Review UI (`#/review`, plus a block on Today)

Today gets a non-task "Review" card: *"7 due · 3 new · ~2 min"* (8 s per card), with **Start**. It is deliberately not a plan task, so `tasksByDay` ids and the completion denominators do not change.

| State | Shows | Keys |
| --- | --- | --- |
| `idle` | Due/new counts, estimated minutes, mastery bar (new / learning / mastered), next-due date if nothing due ("All caught up · next review Thu") | `Enter` start |
| `front` | Card source chip (Concept · W3 / Interview / Missed in W2 check), front text, progress `4 / 12` | `Space` or `Enter` flip, `Esc` leave |
| `back` | Front + answer, four grade buttons labelled with the preview interval (`preview()`: "Again · now", "Hard · 1d", "Good · 4d", "Easy · 2w") | `1` `2` `3` `4` grade, `Space` = Good (3), `U` undo last grade, `Esc` leave |
| `done` | Reviewed n, recall rate (share of grades ≥ 2), streak status ("Today counts" once score ≥ 1), tomorrow's due count, **Review again (n Again'd)** | `Enter` back to Today |
| `empty` | No unlocked cards yet (before day 1) | — |

Rules: keys are ignored when focus is in an input/textarea/contenteditable or a modifier is held; grade buttons are real `<button>`s with `aria-keyshortcuts`. Card flip is an opacity cross-fade (no 3D flip), disabled with `prefers-reduced-motion`. Undo restores the previous `CardState` (or removes the row if the card was new) and moves back one card; one level deep. Each grade is one optimistic `write('card', id, state)` that reverts on failure. Public visitors can flip cards (read-only practice) but grading opens sign-in (existing `gate`).

### 1.5 Code: `srs.ts`

```ts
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
```

```ts
// srs.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { review, retrievability, intervalFor, buildQueue, preview, fromLegacy, mastery, addDays, daysBetween, W, type CardState } from './srs.ts';

const AT = '2026-12-08T09:00:00.000Z';
test('retrievability is 0.9 at t = S and interval inverts it', () => {
  assert.ok(Math.abs(retrievability(10, 10) - 0.9) < 1e-9);
  assert.ok(Math.abs(intervalFor(10, 0.9) - 10) < 1e-9);
  assert.ok(intervalFor(10, 0.8) > 10);
});
test('date helpers', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
});
test('new card: initial stability per grade and due dates', () => {
  const g = review(undefined, 3, '2026-12-08', AT);
  assert.equal(g.s, Math.round(W[2] * 100) / 100);
  assert.equal(g.due, '2026-12-12'); // round(3.71) = 4
  assert.equal(review(undefined, 1, '2026-12-08', AT).due, '2026-12-08'); // again: today
  assert.equal(review(undefined, 4, '2026-12-08', AT).due, '2026-12-22'); // 13.8 → 14
  assert.equal(g.reps, 1);
  assert.deepEqual(g.h, [[AT, 3]]);
});
test('difficulty starts higher for Again and stays in 1..10', () => {
  assert.ok(review(undefined, 1, '2026-12-08', AT).d > review(undefined, 4, '2026-12-08', AT).d);
  let c: CardState | undefined;
  for (let i = 0; i < 20; i++) c = review(c, 1, '2026-12-08', AT);
  assert.ok(c!.d <= 10 && c!.d >= 1);
});
test('Good on time grows stability; Easy grows more; Hard less', () => {
  const c = review(undefined, 3, '2026-12-08', AT);
  const day = c.due;
  const [h, g, e] = ([2, 3, 4] as const).map((x) => review(c, x, day, AT).s);
  assert.ok(h < g && g < e, `${h} ${g} ${e}`);
  assert.ok(g > c.s * 2);
});
test('Again after a gap is a lapse, stability shrinks, due today', () => {
  const c = review(review(undefined, 3, '2026-12-01', AT), 3, '2026-12-05', AT);
  const l = review(c, 1, '2026-12-20', AT);
  assert.equal(l.lapses, 1);
  assert.ok(l.s < c.s);
  assert.equal(l.due, '2026-12-20');
});
test('same-day re-review does not inflate stability', () => {
  const c = review(undefined, 3, '2026-12-08', AT);
  const again = review(c, 3, '2026-12-08', AT);
  assert.equal(again.s, c.s);
});
test('max interval cap', () => {
  let c: CardState | undefined;
  let day = '2026-01-01';
  for (let i = 0; i < 12; i++) { c = review(c, 4, day, AT, { maxInterval: 30 }); day = c.due; }
  assert.equal(daysBetween(c!.last, c!.due), 30);
});
test('history is capped', () => {
  let c: CardState | undefined;
  for (let i = 0; i < 40; i++) c = review(c, 3, '2026-12-08', `t${i}`);
  assert.equal(c!.h.length, 32);
  assert.equal(c!.h.at(-1)![0], 't39');
});
test('preview gives four increasing intervals for a new card', () => {
  const p = preview(undefined, '2026-12-08');
  assert.deepEqual(p, [0, 1, 4, 14]);
});
test('queue: due first by lowest retrievability, then new up to the limit, locked excluded', () => {
  const today = '2026-12-10';
  const a = review(undefined, 3, '2026-12-01', '2026-12-01T10:00:00Z'); // due 12-05, 9 days elapsed
  const b = review(undefined, 3, '2026-12-06', '2026-12-06T10:00:00Z'); // due 12-10, 4 days
  const notDue = review(undefined, 4, '2026-12-09', '2026-12-09T10:00:00Z');
  const cards = [
    { id: 'b', state: b, unlocked: true, order: 0 },
    { id: 'a', state: a, unlocked: true, order: 1 },
    { id: 'nd', state: notDue, unlocked: true, order: 2 },
    { id: 'n1', unlocked: true, order: 5 }, { id: 'n0', unlocked: true, order: 4 },
    { id: 'n2', unlocked: true, order: 6 }, { id: 'lock', unlocked: false, order: 3 },
  ];
  const q = buildQueue(cards, today, { newPerDay: 2 });
  assert.deepEqual(q.due, ['a', 'b']);
  assert.deepEqual(q.fresh, ['n0', 'n1']);
});
test('queue: new cards first seen today count against the limit', () => {
  const today = '2026-12-10';
  const seen = review(undefined, 1, today, '2026-12-10T08:00:00Z');
  const q = buildQueue([{ id: 's', state: seen, unlocked: true, order: 0 }, { id: 'n', unlocked: true, order: 1 }, { id: 'm', unlocked: true, order: 2 }], today, { newPerDay: 2 });
  assert.deepEqual(q.due, ['s']);
  assert.deepEqual(q.fresh, ['n']);
});
test('legacy ratings and mastery', () => {
  assert.equal(fromLegacy('good', '2026-12-08', AT)!.due, '2026-12-12');
  assert.equal(fromLegacy(true, '2026-12-08', AT), undefined);
  assert.equal(mastery(undefined, '2026-12-08'), 'new');
  assert.equal(mastery({ ...fromLegacy('easy', '2026-12-08', AT)!, s: 30 }, '2026-12-08'), 'mastered');
});
```

---

## 2. Streaks and activity

### 2.1 What counts

A learner day is **active when its score reaches 1**. Scores come from stored values only:

| Event (source) | Weight | Notes |
| --- | --- | --- |
| Task done (`task:{id}` `{at}`) | 1 | `{skipped: true}` counts 0 |
| Resource, checkpoint, deliverable, mock, STAR story saved | 1 each | from `at` |
| DSA problem (`dsa:{id}` `log` entry with +1) | 1 each | decrements ignored |
| Card review (`card:*` each `h` entry) | 0.2 | five reviews = an active day |
| Self-check attempt (`quiz:*`) | 1 | |
| Weekly retro saved (`retro:*`) | 1 | |
| Hours entry | `min(1, h × 4)` | 15 min = 1 |
| Daily note | 1 if ≥ 40 chars, else 0.5 | |
| Settings, theme, spend, milestones, palette navigation, plan shifts | 0 | never activity |

Toggling a task off deletes its row, so its activity disappears too: un-ticking yesterday's task can break a streak (correct: the record is what is stored).

### 2.2 Streak rules (tuned for a 60-day plan)

- Walk every learner day from the first active day to today.
- **Active** → streak +1.
- **Neutral** → no change: planned rest and race dates (`plan.isRestDay/isRaceDay` mapped to dates), and dates inside a "shift" gap the learner accepted (§7.3).
- **Today not yet active** → `pending`; never breaks the streak. UI shows "at risk" after 6 pm local.
- **Missed** → a **freeze** is spent automatically if banked (`frozen`: streak kept, not extended); otherwise streak = 0.
- **Freezes**: start with 1, earn 1 per 7 active days, bank capped at 2. Derived on the fly, so they are never stored and cannot drift between devices.
- **Best** = max over the walk.
- Day boundary 4 am local (`setting:rollover_hour`, 0–6). Timezone is the browser's; travelling can shift one boundary, which is acceptable.

This replaces `App.tsx`'s current streak (which counts consecutive *plan days* with a task ticked, regardless of when). The Dashboard grid keeps showing plan-day completion; a new 12-week **activity heatmap** (GitHub-style, 7 rows) shows learner days with the five `DayStatus` values.

### 2.3 Timestamps that must be stored

| Kind | Old value | New value |
| --- | --- | --- |
| `task`, `resource`, `checkpoint`, `deliverable`, `mock` | `true` | `{ at }` (task may add `skipped: true`) |
| `dsa` | `3` | `{ n: 3, at, log: [[at, +1 \| −1], …] }` (log capped at 64) |
| `note` | `"text"` | `{ text, at }` (`at` = last save) |
| `hours` | `{ track, h, day }` | `{ track, h, day, at, src?: 'timer' \| 'manual' \| 'palette' }` |
| `spend` | `{ prov, amt, note, day }` | `+ at` |
| `star` | `{ title, tags, s, t, a, r }` | `+ at` |

Legacy fallbacks in `eventsFrom`: `task:d{n}-i = true` → date of plan day n; `hours` without `at` → date of its `day`; `note:{n}` string → date of plan day n; other legacy booleans carry no date and are ignored for streaks (they still count as done). In Supabase mode the backfill in §8.4 turns `updated_at` into `at`, which is more accurate.

### 2.4 Code: `activity.ts`

```ts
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
```

```ts
// activity.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, eventsFrom, dayScores, streak } from './activity.ts';

const IST = { timeZone: 'Asia/Kolkata' };
const at = (day: string, hh = '10') => `${day}T${hh}:00:00+05:30`;
test('dayKey: local zone with a 4 am rollover', () => {
  assert.equal(dayKey('2026-12-08T20:00:00Z', IST), '2026-12-08'); // 01:30 IST on the 9th → still the 8th
  assert.equal(dayKey('2026-12-08T23:00:00Z', IST), '2026-12-09'); // 04:30 IST
  assert.equal(dayKey('2026-12-08T20:00:00Z', { ...IST, rolloverHour: 0 }), '2026-12-09');
});
test('eventsFrom: weights, legacy fallbacks, exclusions', () => {
  const legacy = (d: number) => (d === 3 ? '2026-09-30' : undefined);
  const ev = eventsFrom({
    'task:d3-0': true, // legacy → plan date of day 3
    'task:d4-1': { at: at('2026-10-01') },
    'task:d5-0': { at: at('2026-10-02'), skipped: true },
    'resource:r1': true, // legacy without date: ignored
    'resource:r2': { at: at('2026-10-01') },
    'hours:abc': { track: 'build', h: 0.25, day: 4, at: at('2026-10-01') },
    'hours:old': { track: 'learn', h: 2, day: 3 },
    'note:3': 'short',
    'note:4': { text: 'x'.repeat(50), at: at('2026-10-01') },
    'card:q:rag': { h: [[at('2026-10-01'), 3], [at('2026-10-02'), 4]] },
    'dsa:arrays': { n: 2, at: at('2026-10-02'), log: [[at('2026-10-02'), 1], [at('2026-10-02'), 1], [at('2026-10-02'), -1], [at('2026-10-02'), 1]] },
    'setting:start_date': '2026-09-28', 'spend:s1': { amt: 1, at: at('2026-10-01') }, 'milestone:m': { at: at('2026-10-01') },
  }, legacy);
  const s = dayScores(ev, IST);
  assert.equal(s.get('2026-09-30'), 1 + 1 + 0.5); // legacy task + legacy hours + short note
  assert.equal(s.get('2026-10-01'), 1 + 1 + 1 + 1 + 0.2); // task, resource, hours, note, one review
  assert.equal(s.get('2026-10-02'), 0.2 + 3); // skipped task does not count; 3 DSA increments
});
const scores = (o: Record<string, number>) => new Map(Object.entries(o));
test('streak: consecutive days, today pending does not break', () => {
  const st = streak(scores({ '2026-12-05': 1, '2026-12-06': 2, '2026-12-07': 1 }), '2026-12-08');
  assert.equal(st.current, 3);
  assert.equal(st.todayActive, false);
  assert.equal(st.atRisk, true);
  assert.equal(st.status.get('2026-12-08'), 'pending');
});
test('streak: below-threshold day is a miss; starting freeze covers one', () => {
  const st = streak(scores({ '2026-12-01': 1, '2026-12-02': 0.4, '2026-12-03': 1 }), '2026-12-03');
  assert.equal(st.status.get('2026-12-02'), 'frozen');
  assert.equal(st.current, 2);
  assert.equal(st.freezes, 0);
});
test('streak: two misses with one freeze resets', () => {
  const st = streak(scores({ '2026-12-01': 1, '2026-12-04': 1 }), '2026-12-04');
  assert.equal(st.status.get('2026-12-02'), 'frozen');
  assert.equal(st.status.get('2026-12-03'), 'missed');
  assert.equal(st.current, 1);
  assert.equal(st.best, 1);
});
test('streak: neutral rest and race days neither count nor break', () => {
  const st = streak(scores({ '2026-11-20': 1, '2026-11-23': 1 }), '2026-11-23', new Set(['2026-11-21', '2026-11-22']), { freezeStart: 0 });
  assert.equal(st.current, 2);
  assert.equal(st.status.get('2026-11-21'), 'neutral');
});
test('streak: freezes are earned every 7 active days and capped', () => {
  const o: Record<string, number> = {};
  for (let d = 1; d <= 21; d++) o[`2026-11-${String(d).padStart(2, '0')}`] = 1;
  const st = streak(scores(o), '2026-11-21', new Set(), { freezeStart: 0, freezeCap: 2 });
  assert.equal(st.current, 21);
  assert.equal(st.freezes, 2);
  assert.equal(st.best, 21);
  assert.equal(st.activeDays, 21);
});
test('streak: best survives a reset; empty history is zero', () => {
  const st = streak(scores({ '2026-11-01': 1, '2026-11-02': 1, '2026-11-03': 1, '2026-11-10': 1 }), '2026-11-10', new Set(), { freezeStart: 0 });
  assert.equal(st.best, 3);
  assert.equal(st.current, 1);
  assert.equal(streak(new Map(), '2026-11-10').current, 0);
});
```

---

## 3. Weekly self-checks (quizzes)

### 3.1 Content

`roadmap.yaml` gets `quizzes:` — one per numbered week, 6–10 items, written fresh (never copied from `link-only` sources):

```yaml
quizzes:
  - week: w2
    items:
      - { id: emb-cosine, type: single, q: "Why normalise embeddings before cosine search?", options: [...], answer: 1, why: "..." }
      - { id: eval-labels, type: multi, q: "Which labels belong in a RAG eval set?", options: [...], answer: [0, 2, 3] }
      - { id: structured-out, type: recall, q: "Explain how structured outputs are enforced.", points: ["...", "..."] }
```

### 3.2 Flow (`#/quiz/w2`)

1. **Intro**: week title, item count, best score so far, "~6 min", **Start** (or **Retry missed (3)** if a previous attempt left misses).
2. **Item** (one per screen, progress dots):
   - `single`: radio list, keys `1`–`9` pick, `Enter` check.
   - `multi`: checkboxes ("pick all that apply"), `1`–`9` toggle, `Enter` check.
   - `recall` (free recall, self-graded): a textarea "Answer in your own words" (optional, kept in the attempt), **Show model answer** → `points` shown beside the learner's text → self-grade **Missed (1) · Partly (2) · Got it (3)** = 0 / 0.5 / 1.
   - After **Check**: correct/incorrect marking per option, `why`, **Next** (`Enter`). No changing an answer after checking.
3. **Result**: score `7.5 / 9 (83 %)`, pass mark 70 %, list of missed items with answers, buttons **Retry missed**, **Retake all (shuffled)**, **Add misses to review** (on by default, see 3.4), **Back to week**.

### 3.3 Scoring

- `single`: 1 if exactly the right option, else 0.
- `multi`: `max(0, (correct picks − wrong picks) / number of correct options)`, rounded to 0.01. So guessing all options scores 0.
- `recall`: the self-grade.
- Attempt `pct = Σ / items`; **passed** when a **full** attempt reaches 70 %. Retries never change "best" (they are practice), but an item counts as known once its latest attempt scored 1 (`quizStatus`).

### 3.4 Storage and links

- Append-only, one row per attempt: `quiz:{weekId}.{attemptId}` → `{ at, mode: 'full' | 'retry', items: [ids], answers: { itemId: { pick?, self?, text? } }, score, max }`. Recall text trimmed to 1,000 chars each (keeps the row under 20 KB).
- Missed items (score < 1) create `card:x:{weekId}.{itemId}` with a first review of Again (due today); unless **Add misses to review** was unticked.
- The weekly retro (§6.1) shows the week's best score; `quiz-{week}` and `quiz-{week}-perfect` milestones.
- Plan screen: each week row shows a check badge (untried / best % / passed).

### 3.5 Code: `quiz.ts`

```ts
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
```

```ts
// quiz.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreItem, scoreAttempt, quizStatus, type QuizItem, type Attempt } from './quiz.ts';

const items: QuizItem[] = [
  { id: 's', type: 'single', q: 'q', options: ['a', 'b'], answer: 1 },
  { id: 'm', type: 'multi', q: 'q', options: ['a', 'b', 'c', 'd'], answer: [0, 2] },
  { id: 'r', type: 'recall', q: 'q', points: ['p'] },
];
test('item scoring', () => {
  assert.equal(scoreItem(items[0], { pick: [1] }), 1);
  assert.equal(scoreItem(items[0], { pick: [0, 1] }), 0);
  assert.equal(scoreItem(items[1], { pick: [0, 2] }), 1);
  assert.equal(scoreItem(items[1], { pick: [0] }), 0.5);
  assert.equal(scoreItem(items[1], { pick: [0, 1] }), 0);
  assert.equal(scoreItem(items[1], { pick: [0, 1, 2, 3] }), 0);
  assert.equal(scoreItem(items[2], { self: 0.5 }), 0.5);
  assert.equal(scoreItem(items[2], undefined), 0);
});
test('attempt score and pass mark', () => {
  const r = scoreAttempt(items, { s: { pick: [1] }, m: { pick: [0, 2] }, r: { self: 0.5 } });
  assert.equal(r.score, 2.5);
  assert.equal(r.passed, true);
  assert.deepEqual(r.missed, ['r']);
  assert.equal(scoreAttempt(items, { s: { pick: [1] } }).passed, false);
});
test('status: retry clears misses, best counts full attempts only', () => {
  const a1: Attempt = { at: '2026-10-04T10:00:00Z', mode: 'full', items: ['s', 'm', 'r'], answers: { s: { pick: [0] }, m: { pick: [0, 2] }, r: { self: 1 } }, score: 2, max: 3 };
  const a2: Attempt = { at: '2026-10-05T10:00:00Z', mode: 'retry', items: ['s'], answers: { s: { pick: [1] } }, score: 1, max: 1 };
  const st = quizStatus(items, [a2, a1]);
  assert.deepEqual(st.missed, []);
  assert.ok(Math.abs(st.best - 2 / 3) < 1e-9);
  assert.equal(st.passed, false);
  assert.equal(quizStatus(items, []).untried.length, 3);
});
```

---

## 4. Concept map (`#/map`, glossary at `#/map?list`)

### 4.1 Content

```yaml
concepts:
  - id: embeddings
    term: Embeddings
    week: w2
    def: "Dense vectors where distance approximates meaning; the index key for semantic search."
    example: "text-embedding-3-small → 1,536 floats per chunk"   # optional
    requires: [tokens]           # concept ids, same or earlier week (validated, no cycles)
    resources: [openai-embeddings-guide]   # resource ids
```

Target ~50–70 concepts (6–9 per week). Zod checks: unique ids, `requires` exist, required concept's week ≤ this week, no cycles (DFS), resources exist.

### 4.2 Rendering: layered SVG, no dependencies

Chosen over a force layout: deterministic (same picture every visit, no jitter, testable), reads left-to-right as the curriculum timeline, and is ~70 lines.

- **Columns** = weeks (x = column × 200 px). **Rows** ordered by the barycenter heuristic: 4 alternating sweeps, ordering each column by the mean row of its prerequisites (left→right) or dependents (right→left). Verified: the test graph goes from >0 crossings to 0.
- **Nodes**: `<g role="button" tabindex="0">` with a 160×40 rounded rect, the term (truncated at 20 chars, full term in `<title>`), and a 6 px mastery dot. Fill by state, using `organic.css` tokens: locked (week not started: dashed outline, muted), new, learning, overdue (warm), mastered (`S ≥ 21` d, sage).
- **Edges**: cubic Béziers from prerequisite right edge to dependent left edge, 1.5 px, arrowhead marker.
- **Week header row** (sticky): "W3 · RAG" with the week's quiz badge; current week column has a tinted background.
- Container: `overflow-x: auto` with the SVG at natural size (~1.8k × ~500 px), scroll-snap per column; "Jump to this week" button scrolls the current week into view on open.

### 4.3 Interactions

- **Hover / focus** a node → `related(id)` (all ancestors and descendants) stays at full opacity, everything else drops to 0.2; edges on the path get the accent colour. Transition 120 ms; none under reduced motion.
- **Click / Enter** → side panel (desktop) or bottom sheet (mobile): term, definition, example; **Needs** and **Leads to** chips (click jumps and re-centres); resources with their done toggles; SRS line "Due in 3 days · stability 12 d" + **Review now** (single-card session) ; **Open in glossary**.
- **Keyboard**: arrows move between nodes (left/right = neighbouring column at the nearest row, up/down within the column), `Enter` opens, `Esc` closes, `/` focuses the filter.
- **Filter box**: fuzzy (`fuzzy.ts`) over term + def; non-matches dim.
- URL: `#/map/embeddings` opens with that node selected (shareable, also the palette target).

### 4.4 Mobile and glossary fallback

Both views render; CSS media queries (repo convention, no JS width checks) show the SVG at ≥ 720 px and the **list** below: concepts grouped by week, each row = mastery dot, term, one-line def, "needs: Tokens, Attention" chips; tap opens the same sheet. The list doubles as the **glossary** (`#/map?list` forces it at any width, with an A–Z toggle). Accessibility: the SVG nodes are focusable buttons whose `aria-label` reads "Embeddings, week 2, learning; needs Tokens", so the graph is usable without sight; the list view carries the same information in reading order.

### 4.5 Code: `conceptmap.ts`

```ts
// Concept map layout: one column per week, rows ordered by the barycenter heuristic to cut edge crossings.
// Pure; the component renders the result as SVG. ~60 nodes, no dependencies.

export type CNode = { id: string; col: number; requires: string[] };
export type Placed = { id: string; col: number; row: number; x: number; y: number };
export type Dims = { colW?: number; rowH?: number; pad?: number; nodeW?: number };

export function layout(nodes: CNode[], dims: Dims = {}) {
  const { colW = 200, rowH = 56, pad = 24, nodeW = 160 } = dims;
  const cols = new Map<number, string[]>();
  for (const n of nodes) cols.set(n.col, [...(cols.get(n.col) ?? []), n.id]);
  const keys = [...cols.keys()].sort((a, b) => a - b);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const succ = new Map<string, string[]>();
  for (const n of nodes) for (const r of n.requires) if (byId.has(r)) succ.set(r, [...(succ.get(r) ?? []), n.id]);
  const rowOf = new Map<string, number>();
  const place = () => keys.forEach((k) => cols.get(k)!.forEach((id, i) => rowOf.set(id, i)));
  place();
  const bary = (ids: string[], fallback: number) =>
    ids.length ? ids.reduce((a, id) => a + rowOf.get(id)!, 0) / ids.length : fallback;
  for (let pass = 0; pass < 4; pass++) {
    const order = pass % 2 === 0 ? keys.slice(1) : keys.slice(0, -1).reverse();
    for (const k of order) {
      const col = cols.get(k)!;
      const nb = (id: string) => (pass % 2 === 0 ? byId.get(id)!.requires.filter((r) => byId.has(r)) : succ.get(id) ?? []);
      col.sort((a, b) => bary(nb(a), rowOf.get(a)!) - bary(nb(b), rowOf.get(b)!));
      col.forEach((id, i) => rowOf.set(id, i));
    }
  }
  const colIndex = new Map(keys.map((k, i) => [k, i]));
  const placed: Placed[] = nodes.map((n) => ({
    id: n.id, col: n.col, row: rowOf.get(n.id)!,
    x: pad + colIndex.get(n.col)! * colW, y: pad + rowOf.get(n.id)! * rowH,
  }));
  const at = new Map(placed.map((p) => [p.id, p]));
  const edges = nodes.flatMap((n) => n.requires.filter((r) => at.has(r)).map((r) => {
    const a = at.get(r)!, b = at.get(n.id)!;
    const x1 = a.x + nodeW, y1 = a.y + rowH / 2 - 8, x2 = b.x, y2 = b.y + rowH / 2 - 8;
    const mx = (x1 + x2) / 2;
    return { from: r, to: n.id, d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}` };
  }));
  const maxRows = Math.max(0, ...[...cols.values()].map((c) => c.length));
  return { nodes: placed, edges, width: pad * 2 + (keys.length - 1) * colW + nodeW, height: pad * 2 + maxRows * rowH };
}

/** Everything a concept depends on and everything that depends on it: the hover highlight. */
export function related(nodes: CNode[], id: string): Set<string> {
  const req = new Map(nodes.map((n) => [n.id, n.requires]));
  const dep = new Map<string, string[]>();
  for (const n of nodes) for (const r of n.requires) dep.set(r, [...(dep.get(r) ?? []), n.id]);
  const out = new Set([id]);
  const walk = (start: string, next: (x: string) => string[]) => {
    const stack = [start];
    while (stack.length) for (const m of next(stack.pop()!)) if (!out.has(m)) { out.add(m); stack.push(m); }
  };
  walk(id, (x) => req.get(x) ?? []);
  walk(id, (x) => dep.get(x) ?? []);
  return out;
}

export const crossings = (nodes: CNode[], placed: Placed[]) => {
  const p = new Map(placed.map((x) => [x.id, x]));
  const es = nodes.flatMap((n) => n.requires.filter((r) => p.has(r)).map((r) => [p.get(r)!, p.get(n.id)!] as const));
  let c = 0;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const [a, b] = es[i], [e, f] = es[j];
    if (a.col === e.col && b.col === f.col && (a.row - e.row) * (b.row - f.row) < 0) c++;
  }
  return c;
};
```

```ts
// conceptmap.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, related, crossings, type CNode } from './conceptmap.ts';

const nodes: CNode[] = [
  { id: 'tokens', col: 1, requires: [] }, { id: 'attention', col: 1, requires: [] },
  { id: 'embeddings', col: 2, requires: ['attention'] }, { id: 'prompting', col: 2, requires: ['tokens'] },
  { id: 'rag', col: 3, requires: ['embeddings'] }, { id: 'evals', col: 3, requires: ['prompting'] },
];
test('columns by week, rows reordered to remove crossings', () => {
  const naive = nodes.map((n) => ({ id: n.id, col: n.col, row: nodes.filter((m) => m.col === n.col).indexOf(n), x: 0, y: 0 }));
  assert.ok(crossings(nodes, naive) > 0);
  const l = layout(nodes);
  assert.equal(crossings(nodes, l.nodes), 0);
  assert.equal(new Set(l.nodes.filter((n) => n.col === 1).map((n) => n.x)).size, 1);
  assert.equal(l.edges.length, 4);
  assert.match(l.edges[0].d, /^M\d+,\d+ C/);
  assert.equal(l.width, 24 * 2 + 2 * 200 + 160);
});
test('related: ancestors and descendants only', () => {
  assert.deepEqual([...related(nodes, 'embeddings')].sort(), ['attention', 'embeddings', 'rag']);
});
```

---

## 5. Command palette (⌘K / Ctrl+K)

### 5.1 Registry

```ts
type Ctx = { hub: Hub; close(): void; push(page: PalettePage): void };
type Command = {
  id: string;                    // stable, used for recents: 'nav:today', 'task:d12-1', 'res:karpathy-llm'
  title: string;                 // what is matched and shown
  group: 'Suggested' | 'Go to' | 'Today' | 'Actions' | 'Resources' | 'Concepts' | 'Weeks' | 'Days';
  keywords?: string;             // extra match text (0.6 weight)
  hint?: string;                 // right-hand text: shortcut or state ('Done', '3 due')
  icon?: IconName;
  writes?: boolean;              // gated: public visitors see a lock and get sign-in
  run(ctx: Ctx): void;           // or push a sub-page
};
type Provider = (hub: Hub) => Command[];  // static + dynamic providers, concatenated per open
type PalettePage = { title: string; placeholder: string; commands: (q: string) => Command[] };
```

Providers live in `src/components/palette/commands.ts`; the palette (`Palette.tsx`) is generic. Built once per open (≈ 300 commands: 16 pages, ~4 tasks, 83 resources, ~60 concepts, 9 weeks, 60 days, ~25 actions); fuzzy search per keystroke is < 2 ms.

### 5.2 Contents

| Group | Commands |
| --- | --- |
| Suggested (empty query) | Next undone task today · Start review (n due) · Resume focus timer · This week's self-check (if untried) · Weekly review (if due) · Recents (last 5, `localStorage ai60-palette-recent`) |
| Go to | every page in `NAV_GROUPS` (+ "g t", "g d", "g p", "g r" two-key shortcuts outside inputs) |
| Today | each task of the viewed day: "Mark *title* done / not done", "Start focus timer: *title*", carried-over tasks (§7) |
| Actions | Log hours… → track → amount (sub-pages) · Add note to today… (sub-page with textarea, appends to `note:{day}` with a blank line) · Start review · Take this week's self-check · Start weekly review · Share progress card · Go to day… · Toggle dark mode · Settings · Sign in / Sign out · Skip a task… · Plan a catch-up day |
| Resources | every resource: Enter opens the URL (new tab), `⌘Enter` toggles done; hint shows week + done state |
| Concepts | every concept: opens `#/map/{id}`; keywords = def |
| Weeks / Days | "Week 3 · RAG" → Plan with that week; "Day 23" → Today on day 23 (also matches `d23`, `day 23`) |

**Quick syntax** (parsed before fuzzy; shows one synthetic top result): `log 30m build`, `+1h interview`, `+45 learn` → "Log 45 min to Learn"; `note …` → "Add to today's note"; `d23` → "Go to day 23".

### 5.3 Behaviour and accessibility

- Opens on `⌘K`/`Ctrl+K` anywhere (preventDefault), and from a search button in the header. Closes on `Esc` (or goes back one sub-page), backdrop click, or after a non-sub-page run.
- WAI-ARIA combobox: `<input role="combobox" aria-expanded aria-controls aria-activedescendant>` + `<ul role="listbox">` with `role="option"` rows, grouped with `role="group" aria-label`. `↑↓` move (wrap), `Home/End`, `Enter` run, `⌘Enter` secondary action. Focus is trapped, then restored to the previously focused element.
- Matched characters wrapped in `<mark>` from `fuzzy().idx`. Ranking = fuzzy score + recency boost (`+8` for last used, decaying by 1.5 per position).
- Writes go through the same `hub.toggle / addHours / write` as the screens, so optimistic save, revert and gating are unchanged. A toast confirms ("Logged 30 min to Build · Undo").

### 5.4 Code: `fuzzy.ts`

```ts
// Tiny fuzzy matcher for the command palette: every query token must appear as an in-order subsequence.
// Scores reward word starts, runs of consecutive characters and prefixes; returns matched indices for <mark>.

export type Match = { score: number; idx: number[] };
const isBoundary = (t: string, i: number) => i === 0 || /[\s\-_:/.·(]/.test(t[i - 1]) || (/[a-z]/.test(t[i - 1]) && /[A-Z]/.test(t[i]));

function matchToken(tok: string, text: string): Match | null {
  const lo = text.toLowerCase();
  let best: Match | null = null;
  // Try every occurrence of the first char as a start; greedy after that. O(n·m), fine for < 1k items.
  for (let s = lo.indexOf(tok[0]); s !== -1; s = lo.indexOf(tok[0], s + 1)) {
    const idx = [s];
    let score = isBoundary(text, s) ? 10 : 1;
    if (s === 0) score += 6;
    let j = s;
    for (let k = 1; k < tok.length; k++) {
      const n = lo.indexOf(tok[k], j + 1);
      if (n === -1) { score = -1; break; }
      score += n === j + 1 ? 6 : isBoundary(text, n) ? 8 : 1;
      score -= Math.min(3, (n - j - 1) * 0.2);
      idx.push(n);
      j = n;
    }
    if (score >= 0 && (!best || score > best.score)) best = { score, idx };
  }
  return best;
}

export function fuzzy(query: string, text: string): Match | null {
  const toks = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return { score: 0, idx: [] };
  let score = 0;
  const idx = new Set<number>();
  for (const t of toks) {
    const m = matchToken(t, text);
    if (!m) return null;
    score += m.score;
    m.idx.forEach((i) => idx.add(i));
  }
  return { score: score - text.length * 0.02, idx: [...idx].sort((a, b) => a - b) };
}

export type Searchable = { id: string; title: string; keywords?: string };
/** Rank items: title match beats keyword match; `boost` (e.g. recency) breaks near-ties. */
export function search<T extends Searchable>(items: T[], q: string, boost: (t: T) => number = () => 0, limit = 50) {
  const out: { item: T; score: number; idx: number[] }[] = [];
  for (const item of items) {
    const t = fuzzy(q, item.title);
    const k = !t && item.keywords ? fuzzy(q, item.keywords) : null;
    const m = t ?? (k && { score: k.score * 0.6, idx: [] });
    if (m) out.push({ item, score: m.score + boost(item), idx: m.idx });
  }
  return out.sort((a, b) => b.score - a.score || a.item.title.length - b.item.title.length).slice(0, limit);
}
```

```ts
// fuzzy.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuzzy, search } from './fuzzy.ts';

test('subsequence match with indices', () => {
  assert.deepEqual(fuzzy('gtd', 'Go to Dashboard')!.idx, [0, 3, 6]);
  assert.equal(fuzzy('xyz', 'Go to Dashboard'), null);
  assert.deepEqual(fuzzy('', 'anything'), { score: 0, idx: [] });
});
test('word starts and prefixes beat scattered matches', () => {
  assert.ok(fuzzy('res', 'Resources')!.score > fuzzy('res', 'Prompt rescue')!.score);
  assert.ok(fuzzy('lh', 'Log hours')!.score > fuzzy('lh', 'Glyphs')!.score);
});
test('multi-token AND', () => {
  assert.ok(fuzzy('log build', 'Log hours: build'));
  assert.equal(fuzzy('log zzz', 'Log hours: build'), null);
});
test('search ranks, uses keywords, applies boost', () => {
  const items = [
    { id: 'a', title: 'Go to Resources' },
    { id: 'b', title: 'Toggle theme', keywords: 'dark mode light' },
    { id: 'c', title: 'Go to Today' },
    { id: 'd', title: 'Go to Plan' },
  ];
  assert.equal(search(items, 'dark')[0].item.id, 'b');
  assert.equal(search(items, 'tod')[0].item.id, 'c');
  const r = search(items, 'go', (i) => (i.id === 'd' ? 100 : 0));
  assert.equal(r[0].item.id, 'd');
  assert.equal(r.length, 3);
});
```

---

## 6. Weekly review, milestones, share card

### 6.1 Weekly review ritual (`#/retro/{weekId}`)

**When**: from the week's second-to-last day (the weekend "Weekly review" task already exists on both weekend days) until a retro is saved, or 3 days after the week ends. Shown as a banner on Today ("Week 3 review · 5 min") and in the palette's Suggested group. The final stretch and race week have no retro; the last numbered week gets a **plan retro** instead.

**Flow** (4 steps, progress dots, each skippable):

1. **Your week in numbers** (all derived): blocks done / planned, hours by track vs pro-rata target, active days (from `activity.ts`), reviews done and recall rate, self-check best, checkpoint status. One auto-sentence: "Build ran 2 h behind; learn on target."
2. **Self-check**: if the week's quiz is untried or not passed, offer it inline (or "Skip for now").
3. **Reflect**: three short fields: *What went well*, *What got stuck*, *One change for next week*; confidence 1–5 per track (three segmented controls).
4. **Next week**: next week's title, learn/build/interview lines, checkpoint due, backlog carried in (§7), pick **one focus** (radio: learn / build / interview / catch-up).

**Save** writes `retro:{weekId}` → `{ at, well, stuck, change, confidence: { learn, build, interview }, focus, stats: {…snapshot} }` and, if today is a weekend day of that week, marks that day's "Weekly review" task done. The stats snapshot is frozen so later edits to progress do not rewrite history. Retros show in Daily log as cards between days, and the previous week's *One change* is pinned on Today all next week.

### 6.2 Milestone celebrations

- `achieved(snapshot)` (pure) lists everything reached: first task, first review, streak 3/7/14/30/45, hours 10/25/50/100/150/200, reviews 100/500, concepts mastered 10/25/50, four retros, each checkpoint, each week complete (all blocks resolved, ≥ 80 % done), each project shipped (all deliverables), each quiz passed / perfect, halfway (day 30), plan complete.
- Recorded as `milestone:{id}` → `{ at }`, so they are celebrated once across devices. On the first load after the upgrade (`setting:milestones_init` absent) everything already achieved is recorded silently.
- `toCelebrate`: at most **one dialog** (big milestones) per change, other new ones as **toasts** (max 3). Evaluated in a `useEffect` on `items` after the load has finished (never during the initial load).
- Dialog: badge illustration (the logo mark + an icon per family), title, one line of context ("Checkpoint 2 of 7, 3 days early"), buttons **Share card** and **Keep going**.
- **Confetti**: ~60 lines, own `<canvas>` overlay (`position: fixed; pointer-events: none`), 120 particles, gravity + drag, 1.6 s, colours read from CSS tokens, removed on completion. Skipped entirely when `matchMedia('(prefers-reduced-motion: reduce)').matches` or `setting:celebrate` is `quiet` / `off` (quiet = dialog, no confetti; off = toasts only). No sound.

### 6.3 Shareable progress card

- Content (1200 × 630, link-preview ratio): app name and optional display name (`setting:display_name`, off by default), **Day N of 60**, current week title, plan % done, hours (tri-colour bar learn/build/interview against the plan total), current and best streak, checkpoints n/7, concepts mastered, the 60-day grid with today outlined, the site URL. Never notes, emails, spend or retro text.
- Light/dark choice in the share dialog with a live preview (the same SVG inline).
- **PNG**: `shareSvg()` string → `Blob('image/svg+xml')` → `Image` → `canvas` (2× for retina) → `canvas.toBlob('image/png')` → `navigator.share({ files: [png] })` where supported, else download `learning-hub-day-23.png`; also **Copy image** (`navigator.clipboard.write([new ClipboardItem(...)])`).
- **Fonts**: an SVG drawn through `<img>` cannot fetch web fonts, so fonts must be inlined. Self-host Caprasimo and Figtree woff2 under `public/fonts/` (OFL; also removes the Google Fonts request), fetch them once on first share, base64 into `@font-face` rules passed as `fontCss`. Fallback stack keeps the card readable if that fails. Same origin, so the canvas is not tainted.
- Opened from the Dashboard (**Share progress**), milestone dialogs, and the palette.

### 6.4 Code: `milestones.ts`, `share.ts`

```ts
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
```

```ts
// milestones.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { achieved, toCelebrate, type Snapshot } from './milestones.ts';

const base: Snapshot = { planDay: 10, days: 60, tasksDone: 12, reviews: 120, quizzesPassed: ['w1'], perfectQuizzes: [], streakBest: 8, hours: 26,
  checkpointsDone: [{ id: 'day-07-hub-live', title: 'Hub live' }], weeksComplete: [{ id: 'w1', label: 'Week 1' }], projectsShipped: [], mastered: 3, retros: 1 };
test('achieved: ladders and per-item milestones', () => {
  const ids = achieved(base).map((m) => m.id);
  for (const id of ['first-task', 'streak-3', 'streak-7', 'hours-25', 'reviews-100', 'cp-day-07-hub-live', 'week-w1', 'quiz-w1']) assert.ok(ids.includes(id), id);
  for (const id of ['streak-14', 'hours-50', 'halfway', 'finish']) assert.ok(!ids.includes(id), id);
  assert.ok(achieved({ ...base, planDay: 30 }).some((m) => m.id === 'halfway'));
});
test('first run records silently; later runs show one dialog and up to three toasts', () => {
  const all = achieved(base);
  assert.equal(toCelebrate(all, new Set(), false).dialog, undefined);
  assert.deepEqual(toCelebrate(all, new Set(), false).toasts, []);
  assert.equal(toCelebrate(all, new Set(), false).record.length, all.length);
  const r = toCelebrate(all, new Set(['first-task']), true);
  assert.equal(r.dialog?.id, 'streak-7');
  assert.equal(r.toasts.length, 3);
  assert.equal(r.record.length, all.length - 1);
  const none = toCelebrate(all, new Set(all.map((m) => m.id)), true);
  assert.equal(none.dialog, undefined);
  assert.deepEqual(none.toasts, []);
});
```

```ts
// Shareable progress card: a pure SVG string (1200×630) the browser rasterises to PNG via <canvas>.

export type ShareData = {
  appName: string; site: string; name?: string; theme: 'light' | 'dark';
  day: number; days: number; week: string;
  pct: number; hours: { learn: number; build: number; interview: number }; hoursTarget: number;
  streak: number; best: number; checkpoints: [number, number]; mastered: [number, number];
  grid: ('done' | 'part' | 'none' | 'rest' | 'future')[]; // one per plan day
  fontCss?: string; // @font-face rules with data: URLs, so the PNG has the real fonts
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PAL = {
  light: { bg: '#FBF7F0', ink: '#2B2620', mute: '#6E655A', none: '#E9E1D3', part: '#E8B58C', done: '#C8612E', rest: '#B9C7B0', future: '#F2ECE2', learn: '#C8612E', build: '#5E7F5A', interview: '#7A5C9E' },
  dark: { bg: '#1E1B17', ink: '#F3EDE4', mute: '#A89E90', none: '#3A342D', part: '#9A5A33', done: '#E07A43', rest: '#4F6150', future: '#2A2621', learn: '#E07A43', build: '#86A77F', interview: '#A889C9' },
};

export function shareSvg(x: ShareData): string {
  const c = PAL[x.theme];
  const W = 1200, H = 630;
  const stat = (i: number, big: string, label: string) =>
    `<g transform="translate(${64 + i * 200},300)"><text class="n" y="0">${esc(big)}</text><text class="l" y="32">${esc(label)}</text></g>`;
  const total = Math.max(1, x.hours.learn + x.hours.build + x.hours.interview);
  let bx = 64;
  const bars = (['learn', 'build', 'interview'] as const).map((k) => {
    const w = Math.round((x.hours[k] / Math.max(total, x.hoursTarget)) * 760);
    const r = `<rect x="${bx}" y="392" width="${w}" height="14" rx="7" fill="${c[k]}"/>`;
    bx += w;
    return r;
  }).join('');
  const cols = 10, cell = 26, gap = 6, gx = W - 64 - cols * (cell + gap) + gap, gy = 120;
  const grid = x.grid.map((s, i) =>
    `<rect x="${gx + (i % cols) * (cell + gap)}" y="${gy + Math.floor(i / cols) * (cell + gap)}" width="${cell}" height="${cell}" rx="6" fill="${c[s]}"${i + 1 === x.day ? ` stroke="${c.ink}" stroke-width="2"` : ''}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>${x.fontCss ?? ''} text{font-family:Figtree,system-ui,sans-serif;fill:${c.ink}} .h{font-family:Caprasimo,Georgia,serif;font-size:64px} .s{font-size:26px;fill:${c.mute}} .n{font-size:44px;font-weight:700} .l{font-size:18px;fill:${c.mute}} .f{font-size:20px;fill:${c.mute}}</style>
<rect width="${W}" height="${H}" fill="${c.bg}"/>
<text class="f" x="64" y="72">${esc(x.appName)}${x.name ? ` · ${esc(x.name)}` : ''}</text>
<text class="h" x="64" y="170">Day ${x.day} of ${x.days}</text>
<text class="s" x="64" y="216">${esc(x.week)}</text>
${stat(0, `${Math.round(x.pct)}%`, 'plan done')}${stat(1, `${Math.round(total)} h`, `of ${x.hoursTarget} h`)}${stat(2, `${x.streak}`, `day streak · best ${x.best}`)}
${stat(3, `${x.checkpoints[0]}/${x.checkpoints[1]}`, 'checkpoints')}
<rect x="64" y="392" width="760" height="14" rx="7" fill="${c.none}"/>${bars}
<text class="l" x="64" y="440">Learn ${Math.round(x.hours.learn)} h · Build ${Math.round(x.hours.build)} h · Interview ${Math.round(x.hours.interview)} h · ${x.mastered[0]}/${x.mastered[1]} concepts mastered</text>
${grid}
<text class="f" x="64" y="${H - 48}">${esc(x.site)}</text>
</svg>`;
}
```

```ts
// share.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareSvg } from './share.ts';

test('share card: escapes text, one cell per day, marks today', () => {
  const svg = shareSvg({ appName: 'Learning Hub', site: 'learn.example', name: '<A & B>', theme: 'light', day: 3, days: 60, week: 'Week 1 · LLMs',
    pct: 4.6, hours: { learn: 3, build: 2, interview: 1 }, hoursTarget: 180, streak: 3, best: 3, checkpoints: [0, 7], mastered: [2, 60],
    grid: Array.from({ length: 60 }, (_, i) => (i < 2 ? 'done' : i === 2 ? 'part' : 'future')) });
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('&#60;A &#38; B&#62;'));
  assert.equal((svg.match(/rx="6"/g) ?? []).length, 60);
  assert.equal((svg.match(/stroke-width="2"/g) ?? []).length, 1);
  assert.ok(svg.includes('Day 3 of 60') && svg.includes('5%'));
});
```

(The `PAL` colours are placeholders: map them to `organic.css` tokens resolved at render time.)

---

## 7. Falling behind: catch-up and reschedule

Principle: never silently move the plan. Show the state, offer three tools, let the learner choose. Task ids stay `d{day}-{i}` in every case.

### 7.1 Pace

`pace()` counts past blocks (days before today, rest/race excluded) done or skipped vs planned. Today header shows **On track**, **Slightly behind (≤ 2 h)** or **Behind · 5 blocks, 4 h 20 min**, with a **Catch up** button that opens the options sheet. Capture blocks are perishable: they count in the plan % but never enter the backlog.

### 7.2 Carry-over (automatic, default on)

Today shows a "Carried over" group under the day's tasks: up to 2 backlog tasks, oldest first, within 90 min (`carryOver`). Ticking one writes the original id (`task:d12-1`), so the Plan, Dashboard grid and day view all update. Each carried task has **Skip** (writes `{ at, skipped: true }`: resolved, not done; counts as not done in plan %, but leaves the backlog).

### 7.3 Catch-up day

**Plan a catch-up day** (on any future date or today, typically a weekend): `catchupDay()` fills a budget (default 180 min, adjustable 60–300) with backlog tasks, build first (feeds checkpoints), then learn, then interview, oldest first. The list is frozen at creation: `plan:catchup.{YYYY-MM-DD}` → `{ at, tasks: [ids], min }`. On that date Today shows "Catch-up day" above (or instead of, if the learner chooses) the normal blocks. Unfinished items stay in the backlog.

### 7.4 Shift the start date

Offered only when `suggestShift()` > 0: ≥ 2 consecutive untouched plan days ending yesterday (rest/race skipped). It moves `setting:start_date` forward by that many days (max 7 per shift, 14 in total); done tasks keep their ids, so progress stays on the right plan days. Each shift is recorded `plan:shift.{id}` → `{ at, from, to, days }`, the dates in the gap are treated as **neutral** by the streak, and checkpoint dates shown everywhere move with the plan. **Not offered while the race is ahead and not skipped**: the race is a fixed real-world date, so moving the start would move race day. Then the sheet explains why and offers carry-over, a catch-up day, or "Skip the race" (existing setting).

### 7.5 Re-entry after a long break (≥ 4 untouched days)

On first load a "Welcome back" sheet replaces the banner: what was missed (pace), the review queue size, and the three options above in order of least disruption. Spaced repetition does not need special handling (§1.3).

### 7.6 Code: `catchup.ts`

```ts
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
```

```ts
// catchup.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backlog, pace, carryOver, catchupDay, suggestShift, type T, type CatchupIn } from './catchup.ts';

const day = (d: number): T[] => [
  { id: `d${d}-0`, kind: 'learn', min: 50 }, { id: `d${d}-1`, kind: 'build', min: 55 }, { id: `d${d}-3`, kind: 'capture', min: 15 },
];
const tasksByDay = [[], ...Array.from({ length: 10 }, (_, i) => day(i + 1))];
const mk = (done: string[], touched: number[], today = 6, neutral: number[] = []): CatchupIn => ({
  tasksByDay, today, resolved: (id) => done.includes(id), touched: (d) => touched.includes(d), neutral: (d) => neutral.includes(d),
});

test('backlog skips capture, neutral days and today', () => {
  const b = backlog(mk(['d1-0', 'd1-1', 'd2-0'], [], 4, [3]));
  assert.deepEqual(b.map((t) => t.id), ['d2-1']);
});
test('pace counts every past block', () => {
  const p = pace(mk(['d1-0', 'd1-1', 'd1-3'], [1], 3));
  assert.equal(p.expected, 6);
  assert.equal(p.behind, 3);
  assert.equal(p.missedMin, 105);
  assert.equal(p.status, 'slightly-behind');
});
test('carry-over: oldest first within budget', () => {
  assert.deepEqual(carryOver(mk(['d1-0'], [], 4), 2, 120).map((t) => t.id), ['d1-1', 'd2-0']);
  assert.deepEqual(carryOver(mk([], [], 4), 2, 60).map((t) => t.id), ['d1-0']); // d1-1 would overflow; nothing smaller follows
  assert.deepEqual(carryOver(mk(['d1-0'], [], 4)).map((t) => t.id), ['d1-1']); // default 90 min
});
test('catch-up day: build first, budget respected', () => {
  const c = catchupDay(mk([], [], 4), 180);
  assert.deepEqual(c.tasks.map((t) => t.id), ['d1-1', 'd2-1', 'd3-1']);
  assert.equal(c.minutes, 165);
  assert.equal(c.left, 3);
});
test('shift: run of untouched days, skips neutral, capped, off when race ahead', () => {
  const base = { raceAhead: false, shiftedSoFar: 0 };
  assert.equal(suggestShift({ ...mk([], [1, 2], 6), ...base }), 3);
  assert.equal(suggestShift({ ...mk([], [1, 2, 4], 6), ...base }), 0); // one missed day: carry-over is enough
  assert.equal(suggestShift({ ...mk([], [1], 6, [4]), ...base }), 3);
  assert.equal(suggestShift({ ...mk([], [1, 2], 6), raceAhead: true, shiftedSoFar: 0 }), 0);
  assert.equal(suggestShift({ ...mk([], [1, 2], 6), raceAhead: false, shiftedSoFar: 13 }), 1);
});
```

---

## 8. Data model

### 8.1 All progress kinds

| Kind | item_id format | Value | Write rule |
| --- | --- | --- | --- |
| `task` | `d{day}-{i}` | `{ at, skipped? }` (legacy `true`) | toggle; revert on failure |
| `resource` | resource id | `{ at }` (legacy `true`) | toggle |
| `checkpoint` | checkpoint id | `{ at }` (legacy `true`) | toggle |
| `deliverable` | `{projectId}-{i}` | `{ at }` (legacy `true`) | toggle |
| `mock` | mock id | `{ at }` (legacy `true`) | toggle |
| `dsa` | dsa topic id | `{ n, at, log: [[at, ±1]] }` (legacy number) | counter |
| `flashcard` | question id | `'again' \| 'good' \| 'easy'` | **read-only legacy**, superseded by `card:q:*` |
| `note` | plan day number | `{ text, at }` (legacy string) | no revert |
| `star` | star id | `{ title, tags, s, t, a, r, at }` | upsert |
| `spend` | newId | `{ prov, amt, note, day, at }` | append-only |
| `hours` | newId | `{ track, h, day, at, src? }` | append-only |
| `setting` | name | scalar | upsert |
| **`card`** | `q:{questionId}` · `c:{conceptId}` · `x:{weekId}.{itemId}` | `CardState` (§1.2) | upsert; revert |
| **`quiz`** | `{weekId}.{newId}` | attempt (§3.4) | append-only |
| **`retro`** | week id | retro (§6.1) | upsert; no revert (text) |
| **`milestone`** | milestone id (`streak-7`, `cp-day-07-hub-live`, `week-w3`…) | `{ at }` | insert once |
| **`plan`** | `shift.{newId}` · `catchup.{YYYY-MM-DD}` | shift / catch-up record (§7) | append-only / upsert |

New `setting` names: `srs_new_per_day`, `srs_retention`, `rollover_hour`, `celebrate` (`on`/`quiet`/`off`), `display_name`, `milestones_init`, `carry_over` (bool). Device-only prefs stay in `localStorage` (theme, view mode, palette recents).

Row budget: cards ~70 (12 + ~60 concepts) + quiz misses ~40, attempts ~25, retros 8, milestones ~40, plan ≤ 10 → ~200 extra rows, well inside the 5,000 cap. Largest value: a card at its 32-entry history (~1.3 KB) or a quiz attempt with recall text (≤ ~10 KB).

### 8.2 `store.ts` changes

```ts
export type Kind =
  | 'task' | 'resource' | 'checkpoint' | 'deliverable' | 'mock' | 'dsa'
  | 'flashcard' | 'note' | 'star' | 'spend' | 'hours' | 'setting'
  | 'card' | 'quiz' | 'retro' | 'milestone' | 'plan';

// Readers that accept both shapes. `isOn` keeps working for {at} because it is truthy.
export const isDone = (v: unknown) => !!v && !(typeof v === 'object' && (v as { skipped?: boolean }).skipped);
export const noteText = (v: unknown) => (typeof v === 'string' ? v : (v as { text?: string } | undefined)?.text ?? '');
export const dsaCount = (v: unknown) => (typeof v === 'number' ? v : Number((v as { n?: number } | undefined)?.n) || 0);
export const stamp = (extra: object = {}) => ({ ...extra, at: new Date().toISOString() });
```

`App.tsx`: `toggle` writes `stamp()` instead of `true`; `dayDone` uses `isDone`; `addHours` adds `at`; the streak block is replaced by `streak(dayScores(eventsFrom(items, legacyDay)), dayKey(new Date()), neutralDates)` in a `useMemo`. The Dashboard "Flashcards" KPI becomes "Concepts mastered".

Conflict note: `card` and `dsa` are single rows updated in place, so two devices reviewing the same card on the same day keep the last write (accepted: rare, and the loss is one review). Everything that must not be lost is append-only (`hours`, `spend`, `quiz`, `plan.shift`).

### 8.3 Migration draft: `supabase/migrations/0002_interactive_kinds.sql`

```sql
-- New progress kinds for spaced repetition, self-checks, weekly retros, milestones and plan changes.
-- The 0001 check constraint was declared inline, so Postgres named it progress_kind_check.
alter table public.progress drop constraint progress_kind_check;
alter table public.progress add constraint progress_kind_check check (kind in (
  'task', 'resource', 'checkpoint', 'deliverable', 'mock', 'dsa',
  'flashcard', 'note', 'star', 'spend', 'hours', 'setting',
  'card', 'quiz', 'retro', 'milestone', 'plan'
));

-- item_id shapes used from now on: letters, digits and . : _ - only (all existing ids already match).
alter table public.progress add constraint progress_item_id_chars
  check (item_id ~ '^[A-Za-z0-9._:-]+$') not valid;
alter table public.progress validate constraint progress_item_id_chars;

-- Value shape guards for the new kinds (cheap, catch client bugs early).
alter table public.progress add constraint progress_value_shape check (
  case kind
    when 'card' then jsonb_typeof(value) = 'object' and value ? 's' and value ? 'd' and value ? 'due'
    when 'quiz' then jsonb_typeof(value) = 'object' and value ? 'at' and value ? 'score'
    when 'retro' then jsonb_typeof(value) = 'object' and value ? 'at'
    when 'milestone' then jsonb_typeof(value) = 'object' and value ? 'at'
    when 'plan' then jsonb_typeof(value) = 'object' and value ? 'at'
    else true
  end
);

-- Activity and streak queries read per user by time; not needed for the app (it loads everything),
-- but useful for a future public progress page.
create index if not exists progress_user_updated on public.progress (user_id, updated_at desc);
```

Before applying: confirm the constraint name with `select conname from pg_constraint where conrelid = 'public.progress'::regclass;`. RLS is unchanged (same table); extend `supabase/tests/rls_check.sql` with one `card` and one `quiz` row for user A and assert user B sees 0 rows and cannot insert `kind = 'card'` with user A's id.

### 8.4 Backward compatibility and backfill

1. **Ship the client first.** New readers accept old and new shapes (§8.2); old rows keep working; only writes change shape. Old deployed tabs still read `isOn` truthily, so `{at}` rows look done to them; the only old-client breakage would be notes and DSA (`{text}`, `{n}`), so the hub should force-reload stale tabs (compare a build id in `index.html` on focus) before the first new-shape note or DSA write. Simpler alternative: keep `note` and `dsa` values in the old shape until a week after deploy, then switch.
2. **Supabase backfill (optional, after step 1 is live)**, `0003_backfill_at.sql`, turns `updated_at` into `at` so old activity counts on the real day:

```sql
update public.progress set value = jsonb_build_object('at', updated_at)
  where kind in ('task','resource','checkpoint','deliverable','mock') and value = 'true'::jsonb;
update public.progress set value = jsonb_build_object('text', value #>> '{}', 'at', updated_at)
  where kind = 'note' and jsonb_typeof(value) = 'string';
update public.progress set value = jsonb_build_object('n', (value #>> '{}')::int, 'at', updated_at, 'log', '[]'::jsonb)
  where kind = 'dsa' and jsonb_typeof(value) = 'number';
update public.progress set value = value || jsonb_build_object('at', updated_at)
  where kind in ('hours','spend','star') and jsonb_typeof(value) = 'object' and not value ? 'at';
```

   Caveat: `updated_at` is "last changed", so an old task ticked late shows on the day it was ticked (which is what streaks want).
3. **Demo (`localStorage`) mode**: no backfill; `eventsFrom` falls back to plan dates for tasks, hours and notes.
4. **Flashcards**: `flashcard:*` is read via `fromLegacy` until a `card:q:*` exists; never deleted.
5. **Demo → account import** (already in the backlog): works unchanged; all new kinds are plain rows.

### 8.5 `roadmap.ts` schema additions

```ts
const concept = z.strictObject({
  id: slug, term: text, week: slug, def: text, example: z.string().optional(),
  requires: z.array(slug).default([]), resources: z.array(slug).default([]),
});
const quizItem = z.discriminatedUnion('type', [
  z.strictObject({ id: slug, type: z.literal('single'), q: text, options: z.array(text).min(2), answer: z.number().int().min(0), why: z.string().optional() }),
  z.strictObject({ id: slug, type: z.literal('multi'), q: text, options: z.array(text).min(2), answer: z.array(z.number().int().min(0)).min(1), why: z.string().optional() }),
  z.strictObject({ id: slug, type: z.literal('recall'), q: text, points: z.array(text).min(1) }),
]);
// roadmapSchema: concepts: z.array(concept).default([]), quizzes: z.array(z.strictObject({ week: slug, items: z.array(quizItem).min(1) })).default([])
// questions: add week: slug.optional()
// superRefine: concept ids unique; requires/resources/week exist; required concept's week starts no later; no cycles;
//              quiz week exists and is unique; item ids unique per quiz; answer indices < options.length.
```

---

## 9. Build order

1. `store.ts` readers + `stamp`, `activity.ts`, new streak and heatmap (no schema change needed beyond writes adding `at`). Migration 0002.
2. `srs.ts` + Review page + Today review card, cards from `questions` only (replaces the Interview flashcard panel; Interview keeps DSA and mocks).
3. `concepts` in yaml + concept map + glossary; concept cards join the queue.
4. Command palette.
5. `quizzes` in yaml + self-check page; misses into review.
6. Catch-up (carry-over, catch-up day, shift).
7. Weekly retro, milestones + confetti, share card (self-host fonts).

Each step: changelog entry, `docs/plan.md` decisions, lessons if surprising; `npm test` and `npm run build` green.

## 10. Open questions for the owner

- Should the review queue include the 12 interview questions from day 1, or only from week 2?
- Confetti default: `on` or `quiet`?
- Public progress page (backlog item): reuse `shareSvg` as its hero and add a `public_progress` opt-in setting?
