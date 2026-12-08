// Palette commands and shortcut help for Practice. Merged by src/app/palette/registry.ts.
import type { Command, PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) => {
  const { data, actions: a } = hub;
  const go = (to: Parameters<typeof a.navigate>[0]) => ({ close }: { close: () => void }) => { close(); a.navigate(to); };
  const out: Command[] = [
    { id: 'nav:practice', title: 'Practice', group: 'Go to', icon: 'practice', hint: 'G R', keywords: 'interview drill', run: go({ name: 'practice' }) },
    { id: 'nav:review', title: 'Review cards', group: 'Go to', icon: 'layers', keywords: 'flashcards spaced repetition due', suggested: true, run: go({ name: 'review' }) },
    { id: 'nav:stories', title: 'STAR stories', group: 'Go to', icon: 'mic', keywords: 'behavioural star', run: go({ name: 'stories' }) },
    { id: 'nav:dsa', title: 'DSA', group: 'Go to', icon: 'grid', keywords: 'leetcode neetcode algorithms', run: go({ name: 'dsa' }) },
    { id: 'nav:mocks', title: 'Mock interviews', group: 'Go to', icon: 'target', keywords: 'mocks', run: go({ name: 'mocks' }) },
  ];
  for (const week of [...new Set(data.quizzes.map((q) => q.week))]) {
    const w = data.weeks.find((x) => x.id === week);
    out.push({ id: `quiz:${week}`, title: `Self-check: ${w?.number ? `Week ${w.number}` : w?.title ?? week}`, group: 'Practice', icon: 'check-circle', keywords: `quiz ${w?.title ?? ''}`, run: go({ name: 'quiz', week }) });
  }
  return out;
};

export const shortcuts: ShortcutHelp[] = [];
