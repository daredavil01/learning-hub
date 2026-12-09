// Palette commands and shortcut help for Plan. Merged by src/app/palette/registry.ts.
// Dynamic entries: every week, project, resource (Enter opens it; a second "mark done" command toggles)
// and glossary term / concept.
import type { Command, PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) => {
  const { data, plan, today, actions: a } = hub;
  const go = (to: Parameters<typeof a.navigate>[0]) => ({ close }: { close: () => void }) => { close(); a.navigate(to); };
  const current = plan.phaseOf(today);
  const personal = hub.mode !== 'public' && hub.status === 'during';
  const weekShort = new Map(data.weeks.map((w) => [w.id, w.short]));
  const out: Command[] = [
    { id: 'nav:plan', title: 'Plan: the path', group: 'Go to', icon: 'plan', hint: 'G P', keywords: 'path weeks map journey checkpoints milestones', run: go({ name: 'plan' }) },
    { id: 'nav:week-current', title: `This week: ${plan.label(current)}`, group: 'Go to', icon: 'calendar', hint: 'G W', suggested: personal, run: go({ name: 'week', week: current.id }) },
    { id: 'nav:projects', title: 'Projects', group: 'Go to', icon: 'hammer', hint: 'G J', keywords: 'core build portfolio readme rubric', run: go({ name: 'projects' }) },
    { id: 'nav:library', title: 'Library', group: 'Go to', icon: 'book', hint: 'G L', keywords: 'resources reading links', run: go({ name: 'library' }) },
    { id: 'nav:library-week', title: `Resources for ${current.number ? `week ${current.number}` : current.title}`, group: 'Go to', icon: 'book', keywords: 'library this week reading', run: go(`/plan/library?week=${current.id}`) },
    { id: 'nav:changes', title: '2026 ecosystem changes', group: 'Go to', icon: 'zap', keywords: 'library news mcp owasp changes', run: go('/plan/library?view=changes') },
    { id: 'nav:costs', title: 'Costs', group: 'Go to', icon: 'dollar', keywords: 'library budget free tiers', run: go('/plan/library?view=costs') },
    { id: 'nav:concepts', title: 'Concept map', group: 'Go to', icon: 'network', keywords: 'concepts map graph prerequisites', run: go({ name: 'concepts' }) },
    { id: 'nav:glossary', title: 'Glossary', group: 'Go to', icon: 'list', keywords: 'terms definitions concepts', run: go('/plan/concepts?view=list') },
  ];
  for (const w of data.weeks) {
    out.push({ id: `week:${w.id}`, title: w.number ? `Week ${w.number}: ${w.title}` : w.title, group: 'Weeks', icon: 'calendar', keywords: `w${w.number ?? ''} ${w.short} ${w.learn} ${w.build} ${w.interview}`, run: go({ name: 'week', week: w.id }) });
  }
  for (const p of data.projects) {
    out.push({ id: `project:${p.id}`, title: `Core ${p.number}: ${p.title}`, group: 'Projects', icon: 'hammer', keywords: `${p.summary} ${p.proves}`, run: go({ name: 'project', id: p.id }) });
  }
  for (const r of data.resources) {
    const done = hub.isOn('resource', r.id);
    out.push({
      id: `res:${r.id}`, title: r.title, group: 'Resources', icon: 'book', hint: done ? 'Done' : weekShort.get(r.week),
      keywords: `${r.why} ${r.type ?? r.category} ${r.priority}`,
      run: ({ close }) => { close(); if (r.url) window.open(r.url, '_blank', 'noopener'); else a.navigate(`/plan/library?week=${r.week}&q=${encodeURIComponent(r.title)}`); },
    });
    out.push({ id: `res-done:${r.id}`, title: `${done ? 'Mark not done' : 'Mark done'}: ${r.title}`, group: 'Resources', icon: done ? 'undo' : 'check', keywords: r.why, run: ({ close }) => { close(); a.toggle('resource', r.id); } });
  }
  const nodeFor = new Map((data.concepts?.nodes ?? []).filter((n) => n.glossary).map((n) => [n.glossary!, n.id]));
  for (const g of data.glossary) {
    const node = nodeFor.get(g.id);
    out.push({ id: `term:${g.id}`, title: g.term, group: 'Glossary', icon: 'note', hint: weekShort.get(g.week), keywords: g.definition, run: go(node ? `/plan/concepts?c=${node}` : `/plan/concepts?view=list&term=${g.id}`) });
  }
  return out;
};

export const shortcuts: ShortcutHelp[] = [
  { keys: ['←', '→', '↑', '↓'], label: 'Concept map: move between concepts', scope: 'Plan' },
  { keys: ['Enter'], label: 'Concept map: open the focused concept', scope: 'Plan' },
  { keys: ['Esc'], label: 'Concept map: close the panel', scope: 'Plan' },
];
