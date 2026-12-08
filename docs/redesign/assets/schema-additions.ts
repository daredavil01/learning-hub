// Proposed additions to src/lib/roadmap.ts (Zod 4 via astro/zod). In roadmap.ts, import from 'astro/zod';
// the absolute import below only lets this file run standalone from the scratchpad.
import { z } from '/home/user/learning-hub/node_modules/astro/dist/zod.js';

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
