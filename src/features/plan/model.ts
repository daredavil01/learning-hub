// Plan feature: derived numbers and lookups over roadmap.yaml + the progress map. No React, no DOM.
import type { Plan, Track } from '../../lib/plan.ts';
import type { Checkpoint, Project, Resource, Roadmap, Week } from '../../lib/roadmap.ts';
import type { Hub } from '../../app/hub.tsx';

export const TRACKS: Track[] = ['learn', 'build', 'interview'];
export const PRIORITIES = ['must', 'recommended', 'optional'] as const;
export const PRIORITY_LABEL: Record<Resource['priority'], string> = { must: 'Must', recommended: 'Recommended', optional: 'Optional' };
export const CATEGORIES = ['video', 'course', 'docs', 'book', 'essay', 'repo', 'tool', 'standard'] as const;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const weekName = (w: Week) => (w.number ? `Week ${w.number}` : w.short);
export const weekTitle = (w: Week) => (w.number ? `Week ${w.number}: ${w.title}` : w.title);
export const dayRange = (a: number, b: number) => (a === b ? `Day ${a}` : `Days ${a}–${b}`);
export const daysOf = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);
export const weeksLabel = (w: string) => (/[–-]/.test(w) ? `weeks ${w}` : `week ${w}`);
export const resourceType = (r: Resource) => r.type ?? cap(r.category);

/** Build-step progress ids: `task:build-{weekId}-{i}` (positional; new steps go at the end). */
export const stepId = (week: string, i: number) => `build-${week}-${i}`;
/** Deliverable ids: `deliverable:{projectId}-{i}`, i = index in `deliverables`. */
export const deliverableId = (project: string, i: number) => `${project}-${i}`;

/** Personal overlays only in a workspace (demo or signed in), once progress has loaded. */
export const isPersonal = (hub: Hub) => hub.mode !== 'public';
/** "Where am I" highlights only make sense in a workspace during the plan. */
export const currentDay = (hub: Hub) => (isPersonal(hub) && hub.status === 'during' ? hub.today : null);

export type Ratio = { done: number; total: number };
export const pct = (r: Ratio) => (r.total ? r.done / r.total : 0);

export function blocksIn(hub: Hub, start: number, end: number): Ratio {
  let done = 0, total = 0;
  for (let d = start; d <= end; d++) { total += hub.plan.tasksByDay[d]?.length ?? 0; done += hub.dayDone(d); }
  return { done, total };
}

export function stepsOf(hub: Hub, w: Week): Ratio {
  const steps = w.build_steps ?? [];
  return { done: steps.filter((_, i) => hub.isOn('task', stepId(w.id, i))).length, total: steps.length };
}

export const resourcesOf = (data: Roadmap, weekId: string) => data.resources.filter((r) => r.week === weekId);

export function resourcesDone(hub: Hub, list: Resource[]): Ratio {
  return { done: list.filter((r) => hub.isOn('resource', r.id)).length, total: list.length };
}

/** Planned minutes per track for a range of days (from the daily block templates). */
export function trackMinutes(plan: Plan, start: number, end: number): Record<Track, number> {
  const out: Record<Track, number> = { learn: 0, build: 0, interview: 0 };
  for (let d = start; d <= end; d++) for (const t of plan.tasksByDay[d] ?? []) out[t.hours] += t.min;
  return out;
}

export const hours = (min: number) => {
  const h = Math.round((min / 60) * 2) / 2;
  return `${h} h`;
};

export type DayStatus = 'done' | 'partial' | 'open' | 'today' | 'rest' | 'race' | 'future';
export function dayStatus(hub: Hub, d: number): DayStatus {
  const n = hub.plan.tasksByDay[d]?.length ?? 0;
  const cur = currentDay(hub);
  if (!n) return hub.plan.isRaceDay(d) ? 'race' : 'rest';
  if (cur === d) return 'today';
  if (!isPersonal(hub)) return 'future';
  const k = hub.dayDone(d);
  if (k >= n) return 'done';
  if (k > 0) return 'partial';
  return cur !== null && d > cur ? 'future' : 'open';
}

// ── checkpoints / milestones on the path ────────────────────────────────────────────────────────
export type FlagState = 'done' | 'today' | 'soon' | 'attention' | 'upcoming' | 'plan';
export function flagState(hub: Hub, c: Checkpoint): FlagState {
  if (!isPersonal(hub)) return 'plan';
  if (hub.isOn('checkpoint', c.id)) return 'done';
  const now = hub.dayIndex;
  if (now === c.day) return 'today';
  if (now > c.day) return 'attention';
  if (c.day - now <= 3) return 'soon';
  return 'upcoming';
}
export function flagLabel(hub: Hub, c: Checkpoint, s = flagState(hub, c)): string {
  const n = c.day - hub.dayIndex;
  switch (s) {
    case 'done': return 'Done';
    case 'today': return 'Due today';
    case 'soon': return n === 1 ? 'Tomorrow' : `In ${n} days`;
    case 'attention': return 'Needs attention';
    case 'upcoming': return `In ${n} days`;
    default: return `Day ${c.day}`;
  }
}
export const checkpointsIn = (data: Roadmap, start: number, end: number) => data.checkpoints.filter((c) => c.day >= start && c.day <= end);

// ── projects ────────────────────────────────────────────────────────────────────────────────────
export const weeksOfProject = (data: Roadmap, projectId: string) => data.weeks.filter((w) => w.project === projectId);
export function projectProgress(hub: Hub, p: Project) {
  const weeks = weeksOfProject(hub.data, p.id);
  const steps = weeks.reduce<Ratio>((a, w) => { const s = stepsOf(hub, w); return { done: a.done + s.done, total: a.total + s.total }; }, { done: 0, total: 0 });
  const dels = hub.data.deliverables.map((_, i) => deliverableId(p.id, i));
  const deliverables = { done: dels.filter((id) => hub.isOn('deliverable', id)).length, total: dels.length };
  const rubric = hub.data.rubrics.find((r) => r.project === p.id);
  const rated = rubric ? rubric.criteria.map((c) => rubricLevel(hub, p.id, c.id)).filter((x): x is number => x !== undefined) : [];
  return { weeks, steps, deliverables, rubric, rated };
}
export function rubricLevel(hub: Hub, projectId: string, criterionId: string): number | undefined {
  const v = hub.get('rubric', `${projectId}.${criterionId}`) as { level?: unknown } | undefined;
  return typeof v?.level === 'number' ? v.level : undefined;
}
export const projectField = (hub: Hub, projectId: string, field: 'repo' | 'demo' | 'result') => {
  const v = hub.get('project', `${projectId}.${field}`);
  return typeof v === 'string' ? v : '';
};

// ── 2026 ecosystem changes that touch a week ────────────────────────────────────────────────────
// Each entry's `weeks` in roadmap.yaml decides. Entries without it (forks) fall back to matching the distinctive names in each entry's title (MCP, OWASP, Langfuse …) against the week's text.
// A name only counts if it appears in at most two weeks, so generic words never match everywhere.
const GENERIC = new Set(['the', 'for', 'top', 'and', 'its', 'to', 'of', 'spec', 'free', 'edition', 'still', 'uses', 'closed', 'acquired', 'acquire',
  'acquisition', 'applications', 'repository', 'archived', 'advisory', 'exploited', 'injection', 'agent', 'agents', 'agentic', 'claude', 'llm', 'sql', 'networks']);
function weekText(data: Roadmap, w: Week) {
  const p = data.projects.find((x) => x.id === w.project);
  return [w.title, w.learn, w.build, w.build_sub, w.interview, ...(w.build_steps ?? []), ...(w.build_links ?? []).map((l) => l.label),
    ...resourcesOf(data, w.id).map((r) => `${r.title} ${r.why}`), p ? `${p.study} ${p.summary}` : ''].join(' ').toLowerCase();
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export type Eco = Roadmap['ecosystem'][number];
export function ecosystemByWeek(data: Roadmap): Map<string, Eco[]> {
  const texts = new Map(data.weeks.map((w) => [w.id, weekText(data, w)]));
  const out = new Map<string, Eco[]>();
  for (const e of data.ecosystem) {
    // The entry's own `weeks` wins; the name match below is the fallback for forks that leave it out.
    if (e.weeks?.length) { for (const w of e.weeks) out.set(w, [...(out.get(w) ?? []), e]); continue; }
    const names = e.title.split(/[\s/(),]+/).map((t) => t.replace(/[^A-Za-z0-9.-]/g, '')).filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !GENERIC.has(t.toLowerCase()));
    const hits = new Set<string>();
    for (const n of names) {
      const re = new RegExp(`(^|[^a-z0-9])${esc(n.toLowerCase())}([^a-z0-9]|$)`);
      const weeks = data.weeks.filter((w) => re.test(texts.get(w.id)!)).map((w) => w.id);
      if (weeks.length && weeks.length <= 2) weeks.forEach((w) => hits.add(w));
    }
    for (const w of hits) out.set(w, [...(out.get(w) ?? []), e]);
  }
  return out;
}

// ── library filters (URL query) ─────────────────────────────────────────────────────────────────
export type LibStatus = 'all' | 'todo' | 'reading' | 'done';
export type LibFilter = { q: string; week: string; type: string; prio: string; status: LibStatus };
/** Resources marked "reading": `resource:{id}` → `{ at, reading: true }` (not done for isDone). */
export function readingSet(hub: Hub): Set<string> {
  const out = new Set<string>();
  for (const [id, v] of hub.list<{ reading?: boolean } | null>('resource')) if (v && typeof v === 'object' && v.reading) out.add(id);
  return out;
}
export function filterResources(data: Roadmap, f: LibFilter, isDone: (id: string) => boolean, reading: Set<string>) {
  const q = f.q.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  return data.resources.filter((r) => {
    if (f.week !== 'all' && r.week !== f.week) return false;
    if (f.type !== 'all' && r.category !== f.type) return false;
    if (f.prio !== 'all' && r.priority !== f.prio) return false;
    const done = isDone(r.id);
    if (f.status === 'done' && !done) return false;
    if (f.status === 'todo' && done) return false;
    if (f.status === 'reading' && (done || !reading.has(r.id))) return false;
    if (!words.length) return true;
    const hay = `${r.title} ${r.why} ${resourceType(r)} ${r.cost}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
