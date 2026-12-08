# Schema notes for new-content.yaml

Proposed Zod additions to `src/lib/roadmap.ts` for the new curriculum content. The same code is in
`schema-additions.ts` next to this file. It was run against `roadmap.yaml` merged with `new-content.yaml`
through a patched copy of `roadmap.ts`: the merged file validates, the current `roadmap.yaml` still
validates (every new key is optional or defaults to empty), and two broken references planted on purpose
were caught.

## How to merge

- Every top-level key in `new-content.yaml` becomes a new top-level key in `roadmap.yaml`
  (`week_guides`, `quizzes`, `glossary`, `concepts`, `rubric_levels`, `rubrics`, `reviews`, `milestones`).
- `questions` is the exception. Append its 28 entries to the existing `questions` list (12 + 28 = 40).
  Existing ids are unchanged. No new id clashes with an existing one.
- `week_guides` is a map keyed by week id, kept separate from `weeks` so the existing week entries stay as
  they are. If you want the fields on the weeks instead, add `why`, `objectives` and `outcome` as optional
  fields on the `week` strictObject and drop `week_guides`. The rules are the same.
- Flow-style entries (`{ ... }`) quote any value that contains a comma. In a flow map, an unquoted comma
  splits the value into extra keys. The strict schema catches this, but keep quoting when you edit.

## Wiring into roadmap.ts

```ts
import { contentShape, checkContent } from './roadmap-content.ts'; // or paste the code inline

export const roadmapSchema = z
  .strictObject({
    // ...existing keys...
    ...contentShape,
  })
  .superRefine((r, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    checkContent(r, fail);
    // ...existing checks...
  });

export type Quiz = Roadmap['quizzes'][number];
export type GlossaryTerm = Roadmap['glossary'][number];
export type Milestone = Roadmap['milestones'][number];
```

Also add a `roadmap.test.ts` case (or extend the existing schema test) that loads the real file, so
`npm test` fails on a bad reference.

## Schema code

```ts
import { z } from 'astro/zod';

const text = z.string().min(1);
const slug = z.string().regex(/^[a-z0-9-]+$/, 'use lowercase letters, digits and dashes');
const wordsAtMost = (n: number) => text.refine((s) => s.trim().split(/\s+/).length <= n, `use at most ${n} words`);

// --- Week guides: keyed by week id. -------------------------------------------------------------
export const weekGuide = z.strictObject({
  why: text, // two sentences
  objectives: z.array(text.regex(/^You can /, 'start with "You can"')).min(2).max(5),
  outcome: text,
});

// --- Quizzes: a discriminated union on kind. ---------------------------------------------------------
const quizBase = { id: z.string().regex(/^q-[a-z0-9]+-\d{2}$/, 'use q-{week}-{nn}'), week: slug, q: text };
export const quiz = z.discriminatedUnion('kind', [
  z.strictObject({
    ...quizBase,
    kind: z.literal('choice'),
    options: z.array(text).length(4),
    answer: z.number().int().min(0).max(3), // 0-based index into options
    explain: text,
  }),
  z.strictObject({ ...quizBase, kind: z.literal('recall'), answer: text /* model answer */ }),
]);

// --- Glossary. -----------------------------------------------------------------------------------
export const glossaryTerm = z.strictObject({
  id: slug,
  term: text,
  definition: wordsAtMost(40),
  week: slug,
  related: z.array(slug).default([]),
});

// --- Concept map. --------------------------------------------------------------------------------
export const concepts = z.strictObject({
  nodes: z.array(
    z.strictObject({
      id: slug,
      label: text,
      week: slug,
      track: z.enum(['learn', 'build', 'interview']),
      glossary: slug.optional(), // a glossary id
    }),
  ).min(1),
  edges: z.array(z.strictObject({ from: slug, to: slug, relation: text })),
});

// --- Rubrics. ------------------------------------------------------------------------------------
export const rubricLevel = z.strictObject({ id: slug, label: text });
export const rubric = z.strictObject({
  project: slug, // a projects id
  criteria: z.array(z.strictObject({ id: slug, label: text, levels: z.array(text) })).min(1),
});

// --- Reviews. ------------------------------------------------------------------------------------
const prompt = z.strictObject({ id: slug, prompt: text });
export const reviews = z.strictObject({ weekly: z.array(prompt).min(1), daily: z.array(prompt).min(1) });

// --- Milestones. check is evaluated client-side against the progress map. --------------------------
type Check =
  | { type: 'tasks_done'; count: number }
  | { type: 'resources_done'; week: string }
  | { type: 'build_steps_done'; week: string }
  | { type: 'checkpoint'; id: string }
  | { type: 'streak'; days: number }
  | { type: 'quiz_perfect'; count: number }
  | { type: 'dsa_done'; count: number }
  | { type: 'flashcards_rated'; all: true }
  | { type: 'stars_written'; count: number }
  | { type: 'all'; of: Check[] };
const count = z.number().int().min(1);
export const check: z.ZodType<Check> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('tasks_done'), count }),
    z.strictObject({ type: z.literal('resources_done'), week: slug }),
    z.strictObject({ type: z.literal('build_steps_done'), week: slug }),
    z.strictObject({ type: z.literal('checkpoint'), id: slug }),
    z.strictObject({ type: z.literal('streak'), days: count }),
    z.strictObject({ type: z.literal('quiz_perfect'), count }),
    z.strictObject({ type: z.literal('dsa_done'), count }),
    z.strictObject({ type: z.literal('flashcards_rated'), all: z.literal(true) }),
    z.strictObject({ type: z.literal('stars_written'), count }),
    z.strictObject({ type: z.literal('all'), of: z.array(check).min(2) }),
  ]),
);
export const milestone = z.strictObject({ id: slug, title: text, condition: text, check });

// --- New top-level keys for roadmapSchema's strictObject. --------------------------------------------
// Optional so forks without the new content still build.
export const contentShape = {
  week_guides: z.record(slug, weekGuide).optional(),
  quizzes: z.array(quiz).default([]),
  glossary: z.array(glossaryTerm).default([]),
  concepts: concepts.optional(),
  rubric_levels: z.array(rubricLevel).min(2).optional(),
  rubrics: z.array(rubric).default([]),
  reviews: reviews.optional(),
  milestones: z.array(milestone).default([]),
};

// --- Cross-reference rules: call from roadmapSchema's superRefine. ----------------------------------
type Content = z.infer<z.ZodObject<typeof contentShape>>;
type Base = {
  weeks: { id: string; race?: boolean; build_steps?: string[] }[];
  projects: { id: string }[];
  checkpoints: { id: string }[];
  resources: { week: string }[];
};
export function checkContent(r: Base & Content, fail: (message: string) => void) {
  const weekIds = new Set(r.weeks.map((w) => w.id));
  const weekOrder = new Map(r.weeks.map((w, i) => [w.id, i]));
  const projectIds = new Set(r.projects.map((p) => p.id));
  const checkpointIds = new Set(r.checkpoints.map((c) => c.id));
  const unique = (name: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) fail(`${name}: duplicate id "${id}"`);
      seen.add(id);
    }
  };

  for (const id of Object.keys(r.week_guides ?? {})) if (!weekIds.has(id)) fail(`week_guides: unknown week "${id}"`);

  unique('quizzes', r.quizzes.map((q) => q.id));
  for (const q of r.quizzes) {
    if (!weekIds.has(q.week)) fail(`quiz ${q.id}: unknown week "${q.week}"`);
    if (!q.id.startsWith(`q-${q.week}-`)) fail(`quiz ${q.id}: id must start with q-${q.week}-`);
    if (q.kind === 'choice' && new Set(q.options).size !== q.options.length) fail(`quiz ${q.id}: duplicate options`);
  }

  const termIds = new Set(r.glossary.map((g) => g.id));
  unique('glossary', r.glossary.map((g) => g.id));
  for (const g of r.glossary) {
    if (!weekIds.has(g.week)) fail(`glossary ${g.id}: unknown week "${g.week}"`);
    for (const rel of g.related) {
      if (rel === g.id) fail(`glossary ${g.id}: related to itself`);
      else if (!termIds.has(rel)) fail(`glossary ${g.id}: unknown related term "${rel}"`);
    }
  }

  if (r.concepts) {
    const nodes = new Map(r.concepts.nodes.map((n) => [n.id, n]));
    unique('concepts.nodes', r.concepts.nodes.map((n) => n.id));
    for (const n of r.concepts.nodes) {
      if (!weekIds.has(n.week)) fail(`concept ${n.id}: unknown week "${n.week}"`);
      if (n.glossary && !termIds.has(n.glossary)) fail(`concept ${n.id}: unknown glossary term "${n.glossary}"`);
    }
    const edgeKeys = new Set<string>();
    for (const e of r.concepts.edges) {
      const from = nodes.get(e.from), to = nodes.get(e.to);
      if (!from || !to) { fail(`concept edge ${e.from} → ${e.to}: unknown node`); continue; }
      if (e.from === e.to) fail(`concept edge ${e.from}: points at itself`);
      const key = `${e.from}>${e.to}`;
      if (edgeKeys.has(key)) fail(`concept edge ${key}: duplicate`);
      edgeKeys.add(key);
      // Ideas build forward: an edge never points to an earlier week.
      if (weekOrder.get(from.week)! > weekOrder.get(to.week)!) fail(`concept edge ${key}: points back in time`);
    }
  }

  const levels = r.rubric_levels?.length ?? 0;
  unique('rubrics', r.rubrics.map((x) => x.project));
  if (r.rubrics.length && !levels) fail('rubrics need rubric_levels');
  for (const rb of r.rubrics) {
    if (!projectIds.has(rb.project)) fail(`rubric: unknown project "${rb.project}"`);
    unique(`rubric ${rb.project}`, rb.criteria.map((c) => c.id));
    for (const c of rb.criteria)
      if (c.levels.length !== levels) fail(`rubric ${rb.project}/${c.id}: needs ${levels} levels, has ${c.levels.length}`);
  }

  if (r.reviews) unique('reviews', [...r.reviews.weekly, ...r.reviews.daily].map((p) => p.id));

  unique('milestones', r.milestones.map((m) => m.id));
  const checkRefs = (m: string, c: Check): void => {
    if (c.type === 'checkpoint' && !checkpointIds.has(c.id)) fail(`milestone ${m}: unknown checkpoint "${c.id}"`);
    if ((c.type === 'resources_done' || c.type === 'build_steps_done') && !weekIds.has(c.week))
      fail(`milestone ${m}: unknown week "${c.week}"`);
    if (c.type === 'resources_done' && !r.resources.some((x) => x.week === c.week)) fail(`milestone ${m}: week ${c.week} has no resources`);
    if (c.type === 'build_steps_done' && !r.weeks.find((w) => w.id === c.week)?.build_steps?.length)
      fail(`milestone ${m}: week ${c.week} has no build steps`);
    if (c.type === 'all') c.of.forEach((x) => checkRefs(m, x));
  };
  for (const m of r.milestones) checkRefs(m.id, m.check);
}
```

## Validation rules (enforced by the code above)

| Area | Rule |
| --- | --- |
| week_guides | Keys are existing week ids. 2–5 objectives, each starting "You can ". `why` and `outcome` are not empty. |
| quizzes | Ids are unique and match `q-{week}-{nn}`, with the week matching the `week` field. `week` exists. `choice`: exactly 4 distinct options, `answer` an integer 0–3, `explain` present. `recall`: `answer` is the model answer string, no `options`. |
| glossary | Ids are unique. `week` exists. Definition is 40 words or fewer. Every `related` id exists, and no term lists itself. |
| concepts | Node ids are unique. `week` exists. `track` is learn, build or interview. An optional `glossary` link must exist. Edges point at existing nodes, never at themselves, never twice, and never to an earlier week (ideas build forward). |
| rubrics | One per project at most. `project` exists in `projects`. Criterion ids are unique within a rubric. Each criterion has exactly one descriptor per `rubric_levels` entry, in that order. |
| reviews | Prompt ids are unique across weekly and daily. |
| milestones | Ids are unique. `check` is one of the typed rules. Checkpoint ids exist. Weeks exist and have resources (for `resources_done`) or build steps (for `build_steps_done`). `all` nests 2+ checks. |
| questions | Same shape as today. Ids stay unique across the merged list; the existing duplicate-id check covers this. |

Checks the schema does not run, which were verified once by script and are worth keeping as authoring
rules: each week has 6–8 quiz questions mixing both kinds; correct answers are spread evenly across
positions (11 each at indexes 0–3); every concept node has at least one edge.

## Milestone `check` semantics (for the app)

The client evaluates these against the progress map. Nothing here is stored in git.

| type | Met when |
| --- | --- |
| `tasks_done` | At least `count` `task:*` items are on. Build-step ticks are stored as `task:build-{week}-{i}`, so they count too. |
| `resources_done` | Every resource with `week` = the given week has `resource:{id}` on. |
| `build_steps_done` | `task:build-{week}-{i}` is on for every index of that week's `build_steps` (the ids `BuildDetails.tsx` already writes). |
| `checkpoint` | `checkpoint:{id}` is on. |
| `streak` | `days` consecutive calendar days (user's local time) each have at least one task ticked. This needs a timestamp per tick: either store `{ on: true, at: ISO date }` as the value, or derive the day from the task id (`d{day}-{n}`) mapped to a date with `plan.ts`. The second needs no data change but counts plan days, not the days the work was actually done. |
| `quiz_perfect` | At least `count` weeks where every quiz question was answered correctly. |
| `dsa_done` | The sum of the `dsa:*` counters is at least `count`. The targets add up to 50, so 25 is halfway. |
| `flashcards_rated` | Every `questions` id has a `flashcard:{id}` rating. |
| `stars_written` | At least `count` `star:*` items hold a user-written story. Samples do not count. |
| `all` | Every nested check is met. |

Milestones are derived, so they need no new store kind. Award state can be recomputed on load. If you want
a "celebrated" flag so the confetti shows once, store it under `setting:milestone-seen:{id}`, which also
needs no migration.

## New progress kinds this content implies

CLAUDE.md requires each new kind to be added to `Kind` in `store.ts` **and** to the check constraint in a
new migration (`supabase/migrations/0002_…sql`). RLS is unchanged because these are rows in the same table.

| Kind | item_id | Value |
| --- | --- | --- |
| `quiz` | quiz id, e.g. `q-w3-02` | `{ choice: number }` or `{ recall: string, self: 'got' \| 'partial' \| 'missed' }` |
| `rubric` | `{project}:{criterion}`, e.g. `core-1:grounding` | level id, e.g. `"proficient"` |
| `reflection` | `weekly:{weekId}:{promptId}` or `daily:{day}:{promptId}` | text (like notes: no revert on failure) |

Ids in these keys reference `roadmap.yaml` ids, so the "ids never change" rule now covers quiz, glossary,
concept, rubric criterion, review prompt and milestone ids too. Add that to the header comment of
`roadmap.yaml`.
