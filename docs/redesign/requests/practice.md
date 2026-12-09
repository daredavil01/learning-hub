# Requests from the Practice feature

Shared-file changes Practice needs. Each one has a working fallback in `src/features/practice/`, so nothing is blocked.

## 1. `roadmap.yaml` + `roadmap.ts`: optional `week` on `questions`

Spec §5 says new cards unlock in the week their topic is taught, but `questions` has no week. Add
`week: slug.optional()` to the question schema (with a referential check against `weeks`) and tag the 40
questions (e.g. `tokens-and-cost: w1`, `chunking-strategy: w3`, `safe-agent: w5`).
Fallback today (`deck.ts`): questions without `week` are open from day 1 and sort after the concept cards of
weeks already started, so concepts are never starved by the 5-new-a-day limit.

## 2. `roadmap.yaml` + `roadmap.ts`: Practice screen copy in `copy`

Add to the `copy` schema and YAML (values are the current fallbacks in `src/features/practice/content.ts`):

```yaml
  review_intro: Answer out loud, reveal, then grade how it went. The scheduler brings each card back just before you would forget it.
  mocks_intro: Four full rehearsals near the end of the plan. Tick each one off, then score yourself so the weak spots turn into practice.
  quiz_intro: One self-check per week. Missed questions join your review deck.
  mock_scorecard: [Communication, Design, Cost, Evals, Safety]
```

`mock_scorecard` is `z.array(text).min(1)`; its slugified labels are the keys of `mock:{id}` → `{ at, scores }`.
Once these land, delete the fallbacks in `content.ts`.

## 3. `npm test` glob

`src/features/practice/deck.test.ts` (deck building, legacy seeding, queue summary, review streak) is not run by
`npm test` (it globs `src/lib/*.test.ts`). Either widen the glob to `src/**/*.test.ts` or move `deck.ts` + test to `src/lib/`.

## 4. Docs (QA)

Changelog line for Practice under `[Unreleased]`: "Practice: overview, FSRS review session (keyboard-first,
undo, session summary, public sample card), weekly self-checks with retry/missed cards, inline STAR editor,
DSA counters, mock checklist with scorecards, palette actions."

New stored shapes (no migration needed): `card:x:{weekId}.{quizItemId}` for missed self-check items (CardState);
`mock:{id}` may be `{ at, scores: { dimension: 1–4 } }` (still `isDone`).
