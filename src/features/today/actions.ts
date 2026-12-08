// Palette commands and shortcut help for Today. Merged by src/app/palette/registry.ts.
import type { PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) => {
  const { plan, today, actions: a } = hub;
  return [
    { id: 'nav:today', title: 'Today', group: 'Go to', icon: 'today', hint: 'G T', keywords: 'now do day', suggested: true, run: ({ close }) => { close(); a.navigate({ name: 'today' }); } },
    ...(today > 1 ? [{ id: 'nav:yesterday', title: `Yesterday (day ${today - 1})`, group: 'Go to', icon: 'calendar' as const, run: ({ close }: { close: () => void }) => { close(); a.navigate({ name: 'today', day: today - 1 }); } }] : []),
    ...Array.from({ length: plan.days }, (_, i) => i + 1).map((d) => ({
      id: `day:${d}`,
      title: `Day ${d} · ${plan.fmtLong(d)}`,
      group: 'Days',
      icon: 'calendar' as const,
      keywords: `d${d} ${plan.phaseOf(d).title}`,
      run: ({ close }: { close: () => void }) => { close(); a.navigate({ name: 'today', day: d }); },
    })),
  ];
};

export const shortcuts: ShortcutHelp[] = [];
