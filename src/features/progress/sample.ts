// Sample progress for the public Progress page: what the overview looks like on day 17 of a real run.
// Deterministic (no randomness), so server HTML and hydration match. Clearly labelled "Sample" on screen.
import type { Roadmap } from '../../lib/roadmap.ts';
import type { Plan } from '../../lib/plan.ts';

export const SAMPLE_DAY = 17;

export function sampleProgress(data: Roadmap, plan: Plan) {
  const items: Record<string, unknown> = {};
  const at = (d: number, hh: number, mm = 0) => {
    const x = plan.dateOf(d);
    return new Date(x.getFullYear(), x.getMonth(), x.getDate(), hh, mm).toISOString();
  };
  const lines = data.copy.log_sample.split('\n');
  let n = 0;
  for (let d = 1; d <= SAMPLE_DAY; d++) {
    if (d === 11) continue; // one quiet day: a rest token covers it
    const tasks = plan.tasksByDay[d];
    tasks.forEach((t, i) => {
      if (d === SAMPLE_DAY && i > 0) return; // today: one block in so far
      if ((d === 5 || d === 12) && i === 1) return; // a couple of blocks left for later
      items[`task:${t.id}`] = { at: at(d, 19, i * 10) };
      if (t.kind !== 'capture') items[`hours:s${n++}`] = { track: t.hours, h: (t.min / 60) * (d % 3 === 0 ? 1.2 : 1), day: d, at: at(d, 19, i * 10 + 5), src: 'focus' };
    });
    if (d < SAMPLE_DAY) items[`note:${d}`] = lines.slice(0, 1 + (d % lines.length)).join('\n');
  }
  for (const c of data.checkpoints.filter((c) => c.day <= 14)) items[`checkpoint:${c.id}`] = { at: at(c.day, 21) };
  for (const r of data.resources.filter((r) => r.week === 'w1')) items[`resource:${r.id}`] = { at: at(5, 20) };
  (data.weeks[0].build_steps ?? []).forEach((_, i) => { items[`task:build-${data.weeks[0].id}-${i}`] = { at: at(6, 18) }; });
  items[`deliverable:${data.projects[0].id}-0`] = { at: at(14, 20) };
  items['dsa:arrays'] = 8;
  items['dsa:two-pointers'] = 4;
  data.questions.slice(0, 12).forEach((q, i) => {
    const d = 3 + i;
    items[`card:q:${q.id}`] = { s: i < 3 ? 24 : 6, d: 5, due: '', last: '', first: '', reps: 2, lapses: 0, at: at(d, 8), h: [[at(d, 8), 3], [at(d + 2, 8), 3]] };
  });
  items['spend:s1'] = { prov: data.copy.budget_providers[0], amt: 1.8, note: '', day: 12, at: at(12, 18) };
  items['spend:s2'] = { prov: data.copy.budget_providers[1] ?? 'Other', amt: 2.4, note: '', day: 15, at: at(15, 18) };
  items[`retro:${data.weeks[0].id}`] = { at: at(7, 21), answers: {}, rating: 4 };
  items[`retro:${data.weeks[1].id}`] = { at: at(14, 21), answers: {}, rating: 3 };
  const now = (() => { const x = plan.dateOf(SAMPLE_DAY); return new Date(x.getFullYear(), x.getMonth(), x.getDate(), 20, 30); })();
  return { items, now };
}
