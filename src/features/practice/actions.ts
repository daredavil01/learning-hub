// Palette commands and shortcut help for Practice. Merged by src/app/palette/registry.ts.
import type { Command, PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';
import { quizStatus, fromRoadmap, type Attempt } from '../../lib/quiz.ts';
import { starOf } from './deck.ts';
import { deckFor } from './shared.tsx';

export const actions: PaletteProvider = (hub) => {
  const { data, actions: a } = hub;
  const go = (to: Parameters<typeof a.navigate>[0]) => ({ close }: { close: () => void }) => { close(); a.navigate(to); };
  const personal = hub.mode !== 'public' && hub.ready;
  const { summary } = deckFor(hub);
  const n = summary.queue.length;
  const current = hub.plan.phaseOf(hub.today)?.id;

  const out: Command[] = [
    { id: 'nav:practice', title: 'Practice', group: 'Go to', icon: 'practice', hint: 'G R', keywords: 'interview drill', run: go({ name: 'practice' }) },
    {
      id: 'card:due', title: personal && n ? `Start review · ${summary.due.length} due, ${summary.fresh.length} new` : 'Review cards', group: 'Practice', icon: 'layers',
      hint: personal ? (n ? `${n} due` : 'Caught up') : undefined, keywords: 'review flashcards spaced repetition due fsrs start',
      suggested: personal && n > 0, run: go(personal && n ? '/practice/review?start=1' : { name: 'review' }),
    },
    { id: 'card:stories', title: 'Drill my STAR stories', group: 'Practice', icon: 'mic', keywords: 'review behavioural star cards', run: go('/practice/review?deck=s&start=1') },
    { id: 'nav:stories', title: 'STAR stories', group: 'Go to', icon: 'mic', keywords: 'behavioural star', run: go({ name: 'stories' }) },
    { id: 'nav:dsa', title: 'DSA', group: 'Go to', icon: 'grid', keywords: 'leetcode neetcode algorithms counters', run: go({ name: 'dsa' }) },
    { id: 'nav:mocks', title: 'Mock interviews', group: 'Go to', icon: 'target', keywords: 'mocks scorecard', run: go({ name: 'mocks' }) },
  ];

  const empty = data.stars.find((s) => !starOf(hub.get('star', s.id)));
  if (empty) out.push({ id: 'star:new', title: `New STAR story: ${empty.prompt}`, group: 'Practice', icon: 'plus', keywords: 'write story behavioural', run: go(`/practice/stories?edit=${empty.id}`) });

  for (const week of [...new Set(data.quizzes.map((q) => q.week))]) {
    const w = data.weeks.find((x) => x.id === week);
    const items = data.quizzes.filter((q) => q.week === week).map(fromRoadmap);
    const attempts = hub.list<Attempt>('quiz').filter(([id]) => id.startsWith(`${week}.`)).map(([, v]) => v);
    const st = quizStatus(items, attempts);
    out.push({
      id: `quiz:${week}`, title: `Self-check: ${w?.number ? `Week ${w.number}` : w?.title ?? week}${w?.title && w.number ? ` · ${w.title}` : ''}`, group: 'Practice', icon: 'check-circle',
      keywords: `quiz test self-check ${w?.short ?? ''} ${week}`,
      hint: attempts.length ? `Best ${Math.round(st.best * 100)}%` : week === current ? 'This week' : undefined,
      suggested: personal && week === current && !st.passed && n === 0,
      run: go({ name: 'quiz', week }),
    });
  }
  return out;
};

export const shortcuts: ShortcutHelp[] = [
  { keys: ['Space'], label: 'Reveal the answer (Good once revealed)', scope: 'Review' },
  { keys: ['1–4'], label: 'Grade: Again, Hard, Good, Easy', scope: 'Review' },
  { keys: ['U'], label: 'Undo the last grade', scope: 'Review' },
  { keys: ['Esc'], label: 'End the session', scope: 'Review' },
  { keys: ['1–4'], label: 'Pick an option (recall: 1 Missed, 2 Partly, 3 Got it)', scope: 'Self-check' },
  { keys: ['Enter'], label: 'Check, then next question', scope: 'Self-check' },
  { keys: [isMacLabel(), 'Enter'], label: 'Save the story', scope: 'Stories' },
];
function isMacLabel() { return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl'; }
