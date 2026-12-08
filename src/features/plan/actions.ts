// Palette commands and shortcut help for Plan. Merged by src/app/palette/registry.ts.
import type { Command, PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) => {
  const { data, plan, today, actions: a } = hub;
  const go = (to: Parameters<typeof a.navigate>[0]) => ({ close }: { close: () => void }) => { close(); a.navigate(to); };
  const current = plan.phaseOf(today);
  const out: Command[] = [
    { id: 'nav:plan', title: 'Plan', group: 'Go to', icon: 'plan', hint: 'G P', keywords: 'path weeks map', run: go({ name: 'plan' }) },
    { id: 'nav:week-current', title: `This week: ${plan.label(current)}`, group: 'Go to', icon: 'calendar', hint: 'G W', suggested: true, run: go({ name: 'week', week: current.id }) },
    { id: 'nav:projects', title: 'Projects', group: 'Go to', icon: 'hammer', hint: 'G J', keywords: 'core build portfolio', run: go({ name: 'projects' }) },
    { id: 'nav:library', title: 'Library', group: 'Go to', icon: 'book', hint: 'G L', keywords: 'resources reading links', run: go({ name: 'library' }) },
    { id: 'nav:concepts', title: 'Concepts and glossary', group: 'Go to', icon: 'network', keywords: 'map terms', run: go({ name: 'concepts' }) },
  ];
  for (const w of data.weeks) {
    out.push({ id: `week:${w.id}`, title: w.number ? `Week ${w.number}: ${w.title}` : w.title, group: 'Weeks', icon: 'calendar', keywords: `w${w.number ?? ''} ${w.short} ${w.learn} ${w.build}`, run: go({ name: 'week', week: w.id }) });
  }
  for (const p of data.projects) {
    out.push({ id: `project:${p.id}`, title: `Core ${p.number}: ${p.title}`, group: 'Projects', icon: 'hammer', keywords: p.summary, run: go({ name: 'project', id: p.id }) });
  }
  return out;
};

export const shortcuts: ShortcutHelp[] = [];
