// Palette commands and shortcut help for Progress. Merged by src/app/palette/registry.ts.
import type { Command, PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) => {
  const { plan, today, actions: a } = hub;
  const go = (to: Parameters<typeof a.navigate>[0]) => ({ close }: { close: () => void }) => { close(); a.navigate(to); };
  const week = plan.phaseOf(today);
  const out: Command[] = [
    { id: 'nav:progress', title: 'Progress', group: 'Go to', icon: 'progress', hint: 'G S', keywords: 'stats streak overview dashboard', run: go({ name: 'progress' }) },
    { id: 'nav:log', title: 'Log', group: 'Go to', icon: 'note', keywords: 'journal notes captures daily', run: go({ name: 'log' }) },
    { id: 'nav:budget', title: 'Budget', group: 'Go to', icon: 'dollar', keywords: 'spend cost money', run: go({ name: 'budget' }) },
  ];
  if (week.number) out.push({ id: 'nav:retro', title: `Weekly review: ${plan.label(week)}`, group: 'Go to', icon: 'rotate', keywords: 'retro reflect', run: go({ name: 'retro', week: week.id }) });
  return out;
};

export const shortcuts: ShortcutHelp[] = [];
