// Loads data/roadmap.yaml and validates it. Runs at build time only; an invalid file fails the build.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { z } from 'astro/zod';

const text = z.string().min(1);
const slug = z.string().regex(/^[a-z0-9-]+$/, 'use lowercase letters, digits and dashes');
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD');
const day = z.number().int().min(1);

const week = z.strictObject({
  id: slug,
  number: z.number().int().min(1).optional(),
  short: text,
  start: day,
  end: day,
  title: text,
  learn: text,
  build: text,
  build_sub: z.string().optional(),
  interview: text,
  dsa: z.string().optional(),
  race: z.boolean().optional(),
  event: z.string().optional(), // race name, e.g. Khadakwasla Ultra
  project: slug.optional(), // a projects id: the core project this week builds
  build_steps: z.array(text).optional(),
  build_links: z.array(z.strictObject({ label: text, url: z.url() })).optional(),
});

const resource = z.strictObject({
  id: slug,
  week: slug,
  title: text,
  url: z.url().optional(),
  category: z.enum(['video', 'course', 'docs', 'book', 'essay', 'repo', 'tool', 'standard']),
  type: z.string().optional(),
  cost: text,
  time: text,
  priority: z.enum(['must', 'recommended', 'optional']),
  verified_on: isoDate.optional(),
  license: z.literal('link-only').optional(),
  why: text,
});

const star = z.strictObject({
  id: slug,
  prompt: text,
  sample: z
    .strictObject({ title: text, tags: text, s: text, t: text, a: text, r: text })
    .optional(),
});


// ── Daily block templates (plan.ts) and short screen copy. ───────────────────────────────────────
const trackKind = z.enum(['learn', 'build', 'interview']);
const blockT = z.strictObject({ min: z.number().int().min(1), title: text, sub: z.string() });
const listBlock = blockT.extend({ kind: trackKind, first_day_title: text.optional() });
const blocks = z.strictObject({
  weekday: z.strictObject({
    learn_min: z.number().int().min(1),
    build_min: z.number().int().min(1),
    build_min_dsa_day: z.number().int().min(1),
    dsa: blockT,
    capture: blockT,
  }),
  weekend: z.array(listBlock).min(1),
  final: z.array(listBlock).min(1),
});
const titled = z.strictObject({ title: text, body: text });
const copy = z.strictObject({
  weekly_hours: text,
  weekday_label: text,
  weekend_label: text,
  projects_intro: text,
  stars_intro: text,
  interview_intro: text,
  dsa_note: text,
  log_intro: text,
  log_sample: text,
  budget_intro: text,
  budget_providers: z.array(text).min(1),
  budget_risks: text,
  budget_tip: text,
  staying_current: text,
  rest_day: text, // {event} = race name
  race_day: text,
  review_intro: text,
  mocks_intro: text,
  quiz_intro: text,
  mock_scorecard: z.array(text).min(1), // slugified labels key saved mock scores
  today: z.strictObject({
    sample_title: text, sample_body: text,
    before_one: text, before_many: text, before_lede: text,
    finish_title: text, finish_public: text, finish_user: text,
    welcome_back: text,
  }),
  landing: z.strictObject({
    hero_title: text, hero_hint: text, grid_hint: text,
    tracks_title: text, tracks_lede: text, path_title: text, path_lede: text,
    day_title: text, day_lede: text, day_note: text, practice_title: text, practice_lede: text,
    features: z.strictObject({ review: titled, quiz: titled, map: titled, streak: titled }),
    ship_title: text, fork_title: text, fork_lede: text, creator_title: text, closing_title: text, closing_body: text,
  }),
  onboarding: z.strictObject({
    title: text, skip: text,
    start_q: text, start_hint: text, start_today: text, start_monday: text, start_monday_note: text, start_pick: text,
    hours_q: text, hours_hint: text, hours_weekdays: text, hours_weekends: text,
    fit_more: text, fit_match: text, fit_tight: text, fit_short: text,
    race_q: text, race_hint: text, race_keep: text, race_keep_note: text, race_skip: text, race_skip_note: text,
    finish: text, done_toast: text,
  }),
  about: z.strictObject({
    shape_title: text, tracks_title: text, rhythm_title: text, rhythm_lede: text, saved_title: text, saved_lede: text,
    modes: z.strictObject({ public: titled, demo: titled, user: titled }),
    planned: text, licence_title: text,
    licences: z.array(z.strictObject({ label: text, value: text, url: z.url() })),
    credits: text, more_title: text, fork_lede: text, fork_time: text,
  }),
});

// ── v1 curriculum (docs/redesign/research/04-content-schema-notes.md). ─────────────────────────────
const wordsAtMost = (n: number) => text.refine((s) => s.trim().split(/\s+/).length <= n, `use at most ${n} words`);

const weekGuide = z.strictObject({
  why: text,
  objectives: z.array(text.regex(/^You can /, 'start with "You can"')).min(2).max(5),
  outcome: text,
});

const quizBase = { id: z.string().regex(/^q-[a-z0-9]+-\d{2}$/, 'use q-{week}-{nn}'), week: slug, q: text };
const quiz = z.discriminatedUnion('kind', [
  z.strictObject({
    ...quizBase,
    kind: z.literal('choice'),
    options: z.array(text).length(4),
    answer: z.number().int().min(0).max(3), // 0-based index into options
    explain: text,
  }),
  z.strictObject({ ...quizBase, kind: z.literal('recall'), answer: text /* model answer */ }),
]);

const glossaryTerm = z.strictObject({
  id: slug,
  term: text,
  definition: wordsAtMost(40),
  week: slug,
  related: z.array(slug).default([]),
});

const concepts = z.strictObject({
  nodes: z.array(
    z.strictObject({ id: slug, label: text, week: slug, track: trackKind, glossary: slug.optional() }),
  ).min(1),
  edges: z.array(z.strictObject({ from: slug, to: slug, relation: text })),
});

const rubricLevel = z.strictObject({ id: slug, label: text });
const rubric = z.strictObject({
  project: slug,
  criteria: z.array(z.strictObject({ id: slug, label: text, levels: z.array(text) })).min(1),
});

const reviewPrompt = z.strictObject({ id: slug, prompt: text });
const reviews = z.strictObject({ weekly: z.array(reviewPrompt).min(1), daily: z.array(reviewPrompt).min(1) });

// Milestone checks are evaluated client-side against the progress map (see handoff.md).
export type MilestoneCheck =
  | { type: 'tasks_done'; count: number }
  | { type: 'resources_done'; week: string }
  | { type: 'build_steps_done'; week: string }
  | { type: 'checkpoint'; id: string }
  | { type: 'streak'; days: number }
  | { type: 'quiz_perfect'; count: number }
  | { type: 'dsa_done'; count: number }
  | { type: 'flashcards_rated'; all: true }
  | { type: 'stars_written'; count: number }
  | { type: 'all'; of: MilestoneCheck[] };
const count = z.number().int().min(1);
const check: z.ZodType<MilestoneCheck> = z.lazy(() =>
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
const milestone = z.strictObject({ id: slug, title: text, condition: text, check });

const roadmapObject = z
  .strictObject({
    meta: z.strictObject({
      name: text,
      title: text,
      start_date: isoDate,
      days: day,
      hours: z.strictObject({ learn: z.number(), build: z.number(), interview: z.number() }),
      budget_cap_usd: z.number().positive(),
      repo: z.url(),
      plan_doc: text,
    }),
    author: z.strictObject({
      name: text,
      role: text,
      bio: z.array(text).min(1),
      links: z.array(z.strictObject({ label: text, url: z.url(), note: z.string().optional() })),
    }),
    about: z.strictObject({
      intro: text,
      constraints: z.array(z.strictObject({ label: text, value: text })),
      tracks: z.strictObject({ learn: text, build: text, interview: text }),
      rhythm: z.strictObject({ weekdays: z.array(text), weekends: z.array(text) }),
    }),
    weeks: z.array(week).min(1),
    resources: z.array(resource),
    checkpoints: z.array(z.strictObject({ id: slug, day, title: text })),
    projects: z.array(
      z.strictObject({ id: slug, number: z.number().int(), title: text, weeks: text, summary: text, proves: text, study: text }),
    ),
    deliverables: z.array(text).min(1),
    readme_template: z.array(text),
    existing_projects: z.array(z.strictObject({ name: text, what: text, role: text })),
    ideas: z.array(z.strictObject({ name: text, verdict: text })),
    // week: the week whose topic the question tests; its review card unlocks then (no week = open from day 1).
    questions: z.array(z.strictObject({ id: slug, week: slug.optional(), q: text, points: z.array(text).min(1) })).min(1),
    dsa: z.array(z.strictObject({ id: slug, label: text, target: z.number().int().min(1) })),
    mocks: z.array(z.strictObject({ id: slug, title: text, when: text })),
    interview_loops: z.array(text),
    stars: z.array(star),
    costs: z.array(z.strictObject({ item: text, cost: text, note: text })),
    ecosystem: z.array(
      z.strictObject({
        date: text,
        tag: z.enum(['Standard', 'Spec', 'Security', 'Tooling', 'Acquisition']),
        title: text,
        meaning: text,
        url: z.url().optional(),
        weeks: z.array(slug).optional(), // weeks where this change matters (shown on their week pages)
      }),
    ),
    blocks,
    copy,
    // v1 curriculum. Optional or defaulted so forks without the new content still build.
    week_guides: z.record(slug, weekGuide).optional(),
    quizzes: z.array(quiz).default([]),
    glossary: z.array(glossaryTerm).default([]),
    concepts: concepts.optional(),
    rubric_levels: z.array(rubricLevel).min(2).optional(),
    rubrics: z.array(rubric).default([]),
    reviews: reviews.optional(),
    milestones: z.array(milestone).default([]),
  });

export const roadmapSchema = roadmapObject
  .superRefine((r, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    // Weeks must tile days 1..N with no gaps, and at most one can be the race.
    let next = 1;
    for (const w of r.weeks) {
      if (w.start !== next || w.end < w.start) fail(`week ${w.id}: expected to start on day ${next}`);
      next = w.end + 1;
    }
    if (next - 1 !== r.meta.days) fail(`weeks end on day ${next - 1}, meta.days is ${r.meta.days}`);
    if (r.weeks.filter((w) => w.race).length > 1) fail('only one week can have race: true');
    if (r.weeks[0]?.race) fail('the race cannot be the first week');

    const weekIds = new Set(r.weeks.map((w) => w.id));
    for (const res of r.resources) if (!weekIds.has(res.week)) fail(`resource ${res.id}: unknown week "${res.week}"`);
    for (const c of r.checkpoints) if (c.day > r.meta.days) fail(`checkpoint ${c.id}: day ${c.day} is past the plan`);
    const projectIds = new Set(r.projects.map((p) => p.id));
    for (const w of r.weeks) if (w.project && !projectIds.has(w.project)) fail(`week ${w.id}: unknown project "${w.project}"`);

    checkContent(r, fail);

    const lists = { weeks: r.weeks, resources: r.resources, checkpoints: r.checkpoints, projects: r.projects, questions: r.questions, dsa: r.dsa, mocks: r.mocks, stars: r.stars };
    for (const [name, list] of Object.entries(lists)) {
      const seen = new Set<string>();
      for (const { id } of list) {
        if (seen.has(id)) fail(`${name}: duplicate id "${id}"`);
        seen.add(id);
      }
    }
  });

// Cross-reference rules for the v1 curriculum.
function checkContent(r: z.infer<typeof roadmapObject>, fail: (message: string) => void) {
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
  for (const q of r.questions) if (q.week && !weekIds.has(q.week)) fail(`question ${q.id}: unknown week "${q.week}"`);
  for (const e of r.ecosystem) for (const w of e.weeks ?? []) if (!weekIds.has(w)) fail(`ecosystem "${e.title}": unknown week "${w}"`);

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
  const checkRefs = (m: string, c: MilestoneCheck): void => {
    if (c.type === 'checkpoint' && !checkpointIds.has(c.id)) fail(`milestone ${m}: unknown checkpoint "${c.id}"`);
    if ((c.type === 'resources_done' || c.type === 'build_steps_done') && !weekIds.has(c.week))
      fail(`milestone ${m}: unknown week "${c.week}"`);
    if (c.type === 'resources_done' && !r.resources.some((x) => x.week === c.week)) fail(`milestone ${m}: week ${c.week} has no resources`);
    if (c.type === 'build_steps_done' && !r.weeks.find((w) => w.id === c.week)?.build_steps?.length)
      fail(`milestone ${m}: week ${c.week} has no build steps`);
    if (c.type === 'all') c.of.forEach((x) => checkRefs(m, x));
  };
  for (const m of r.milestones) checkRefs(m.id, m.check);

  // The final-days template needs a block per kind it is indexed by; weekend + final lists keep ids stable.
  if (r.blocks.weekend.length > 4 || r.blocks.final.length > 4) fail('blocks: at most 4 weekend / final blocks (ids d{day}-0..3)');
}

export type Roadmap = z.infer<typeof roadmapSchema>;
export type Week = Roadmap['weeks'][number];
export type Resource = Roadmap['resources'][number];
export type Project = Roadmap['projects'][number];
export type Checkpoint = Roadmap['checkpoints'][number];
export type Question = Roadmap['questions'][number];
export type Star = Roadmap['stars'][number];
export type Quiz = Roadmap['quizzes'][number];
export type GlossaryTerm = Roadmap['glossary'][number];
export type ConceptMap = NonNullable<Roadmap['concepts']>;
export type Rubric = Roadmap['rubrics'][number];
export type Milestone = Roadmap['milestones'][number];

export function loadRoadmap(path = 'data/roadmap.yaml'): Roadmap {
  const result = roadmapSchema.safeParse(parse(readFileSync(path, 'utf8')));
  if (!result.success) throw new Error(`${path} is invalid:\n${z.prettifyError(result.error)}`);
  return result.data;
}
