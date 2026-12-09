// Palette commands and shortcut help for Progress. Merged by src/app/palette/registry.ts.
import type { Command, PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) => {
  const { plan, today, dayIndex, status, actions: a, items, mode } = hub;
  const go = (to: Parameters<typeof a.navigate>[0]) => ({ close }: { close: () => void }) => { close(); a.navigate(to); };
  const week = plan.phaseOf(today);
  const out: Command[] = [
    { id: 'nav:progress', title: 'Progress', group: 'Go to', icon: 'progress', hint: 'G S', keywords: 'stats streak overview dashboard heatmap milestones', run: go({ name: 'progress' }) },
    { id: 'nav:log', title: 'Log', group: 'Go to', icon: 'note', keywords: 'journal notes captures daily stuck', run: go({ name: 'log' }) },
    { id: 'nav:hours-log', title: 'Hours entries', group: 'Go to', icon: 'clock', keywords: 'time log correct remove hours', run: go('/progress/log?view=hours') },
    { id: 'nav:budget', title: 'Budget', group: 'Go to', icon: 'dollar', keywords: 'spend cost money cap', run: go({ name: 'budget' }) },
    { id: 'progress:share', title: 'Share your progress card', group: 'Actions', icon: 'share', keywords: 'image png share card social', run: go('/progress?share=1') },
    { id: 'progress:spend', title: 'Log spend…', group: 'Actions', icon: 'dollar', keywords: 'money cost api', run: ({ close }) => { close(); a.openCapture('$'); } },
  ];
  // The weekly review: suggested in the last two days of a week and up to three days after it, until saved.
  if (mode !== 'public' && status !== 'before') {
    const due = plan.phases.find((w) => w.number && !items[`retro:${w.id}`] && dayIndex >= w.end - 1 && dayIndex <= w.end + 3);
    const target = due ?? (week.number ? week : undefined);
    if (target) out.push({ id: 'nav:retro', title: `Weekly review: ${plan.label(target)}`, group: due ? 'Suggested' : 'Go to', icon: 'rotate', keywords: 'retro reflect weekly review', suggested: !!due, hint: due ? 'Due' : undefined, run: go({ name: 'retro', week: target.id }) });
  }
  return out;
};

export const shortcuts: ShortcutHelp[] = [];
