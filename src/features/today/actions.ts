// Palette commands and shortcut help for Today. Merged by src/app/palette/registry.ts.
import type { Command, PaletteProvider, ShortcutHelp } from '../../app/palette/types.ts';
import { fmtMin } from '../../lib/plan.ts';
import { sendToday } from './bus.ts';
import { tickBlock } from './Blocks.tsx';
import { nowBlock } from './model.ts';

export const actions: PaletteProvider = (hub) => {
  const { plan, today, status, mode, actions: a } = hub;
  const during = status === 'during' && mode !== 'public';
  const next = during ? nowBlock(hub, today) : undefined;
  const toToday = () => { if (hub.route.name !== 'today' || (hub.route.day && hub.route.day !== today)) a.navigate({ name: 'today' }); };
  const cmds: Command[] = [
    { id: 'nav:today', title: 'Today', group: 'Go to', icon: 'today', hint: 'G T', keywords: 'now do day', suggested: !next, run: ({ close }) => { close(); a.navigate({ name: 'today' }); } },
  ];
  if (next) {
    cmds.push(
      { id: 'today:focus', title: `Start focus: ${next.title}`, group: 'Today', icon: 'timer', hint: 'F', keywords: 'timer pomodoro focus start block', suggested: true,
        run: ({ close }) => { close(); toToday(); sendToday({ type: 'focus', taskId: next.id }); } },
      { id: 'today:tick', title: `Mark done: ${next.title}`, group: 'Today', icon: 'check', hint: 'X', keywords: 'tick done complete next block',
        run: ({ close }) => { close(); tickBlock(hub, next, true, today); } },
      { id: 'today:log', title: `Log ${fmtMin(next.min)} to ${next.hours}`, group: 'Today', icon: 'clock', keywords: 'hours time log planned',
        run: ({ close }) => {
          close();
          const id = a.addHours(next.hours, next.min / 60, { day: today, src: 'palette' });
          a.toast(`Logged ${fmtMin(next.min)}`, { action: { label: 'Undo', run: () => a.remove('hours', id) } });
        } },
    );
  }
  if (mode !== 'public') {
    cmds.push(
      { id: 'today:note', title: "Write today's capture", group: 'Today', icon: 'note', hint: 'N', keywords: 'note log journal reflect learned stuck',
        run: ({ close }) => { close(); toToday(); sendToday({ type: 'note' }); } },
    );
  }
  if (during) {
    cmds.push({ id: 'today:catchup', title: 'Catch up or reschedule…', group: 'Today', icon: 'rotate', keywords: 'behind shift start date catch-up skip ahead reschedule',
      run: ({ close }) => { close(); toToday(); sendToday({ type: 'catchup' }); } });
  }
  if (today > 1 && during) cmds.push({ id: 'nav:yesterday', title: `Yesterday (day ${today - 1})`, group: 'Go to', icon: 'calendar', run: ({ close }) => { close(); a.navigate({ name: 'today', day: today - 1 }); } });
  if (today < plan.days && during) cmds.push({ id: 'nav:tomorrow', title: `Tomorrow (day ${today + 1})`, group: 'Go to', icon: 'calendar', run: ({ close }) => { close(); a.navigate({ name: 'today', day: today + 1 }); } });
  for (let d = 1; d <= plan.days; d++) {
    cmds.push({
      id: `day:${d}`,
      title: `Day ${d} · ${plan.fmtLong(d)}`,
      group: 'Days',
      icon: 'calendar',
      keywords: `d${d} ${plan.phaseOf(d).title}`,
      run: ({ close }) => { close(); a.navigate({ name: 'today', day: d }); },
    });
  }
  return cmds;
};

export const shortcuts: ShortcutHelp[] = [
  { keys: ['['], label: 'Previous day', scope: 'Today' },
  { keys: [']'], label: 'Next day', scope: 'Today' },
  { keys: ['.'], label: 'Back to today', scope: 'Today' },
  { keys: ['J'], label: 'Next block', scope: 'Today' },
  { keys: ['K'], label: 'Previous block', scope: 'Today' },
  { keys: ['X'], label: 'Tick the selected block', scope: 'Today' },
  { keys: ['F'], label: 'Start focus on the selected block', scope: 'Today' },
  { keys: ['S'], label: 'Skip the selected block', scope: 'Today' },
  { keys: ['N'], label: 'Write in the day capture', scope: 'Today' },
  { keys: ['Space'], label: 'Focus mode: start / pause', scope: 'Today' },
  { keys: ['D'], label: 'Focus mode: done (tick + log time)', scope: 'Today' },
  { keys: ['Esc'], label: 'Focus mode: exit (keeps the time)', scope: 'Today' },
];
