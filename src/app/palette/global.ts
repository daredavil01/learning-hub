// Global palette commands (theme, settings, capture, account). Feature commands live in each feature.
import { supabase } from '../../lib/store.ts';
import type { Command, PaletteProvider, ShortcutHelp } from './types.ts';

export const globalActions: PaletteProvider = (hub) => {
  const { actions: a, mode } = hub;
  const out: Command[] = [
    { id: 'do:capture', title: 'Quick capture…', group: 'Actions', icon: 'plus', hint: 'C', keywords: 'note log hours spend stuck', suggested: true, run: ({ close }) => { close(); a.openCapture(); } },
    { id: 'do:settings', title: 'Settings', group: 'Actions', icon: 'settings', keywords: 'start date race name celebrate shortcuts preferences', run: () => a.open('settings') },
    { id: 'do:shortcuts', title: 'Keyboard shortcuts', group: 'Actions', icon: 'keyboard', hint: '?', keywords: 'help keys', run: () => a.open('help') },
    { id: 'do:theme-light', title: 'Theme: light', group: 'Actions', icon: 'sun', keywords: 'appearance mode colour', run: ({ close }) => { a.setTheme('light'); close(); } },
    { id: 'do:theme-dark', title: 'Theme: dark', group: 'Actions', icon: 'moon', keywords: 'appearance mode colour night', run: ({ close }) => { a.setTheme('dark'); close(); } },
    { id: 'do:theme-system', title: 'Theme: match system', group: 'Actions', icon: 'monitor', keywords: 'appearance mode colour auto', run: ({ close }) => { a.setTheme('system'); close(); } },
    {
      id: 'do:shortcuts-toggle', title: hub.settings.shortcuts ? 'Turn off single-key shortcuts' : 'Turn on single-key shortcuts', group: 'Actions', icon: 'keyboard',
      run: ({ close }) => { a.setSetting('shortcuts', hub.settings.shortcuts ? false : undefined); close(); },
    },
  ];
  if (mode === 'public') {
    out.push(
      { id: 'do:demo', title: 'Try it free (no account)', group: 'Actions', icon: 'play', keywords: 'demo start', suggested: true, run: ({ close }) => { close(); a.startDemo({ onboarding: true }); } },
      { id: 'do:signin', title: 'Sign in', group: 'Actions', icon: 'log-in', keywords: 'account login', run: () => a.open('signin') },
    );
  } else {
    if (mode === 'demo' && supabase) out.push({ id: 'do:save-account', title: 'Save to an account', group: 'Actions', icon: 'user', keywords: 'sign in sign up sync', run: () => a.open('signin') });
    out.push(
      { id: 'do:public', title: 'View the public site', group: 'Actions', icon: 'eye', keywords: 'landing visitor', run: ({ close }) => { close(); a.navigate('/?public'); } },
      { id: 'do:signout', title: mode === 'demo' ? 'Leave the demo' : 'Sign out', group: 'Actions', icon: 'log-out', keywords: 'log out exit', run: ({ close }) => { close(); a.signOut(); } },
    );
  }
  return out;
};

export const globalShortcuts: ShortcutHelp[] = [
  { keys: ['⌘', 'K'], label: 'Command palette (Ctrl K on Windows and Linux)', scope: 'Anywhere' },
  { keys: ['/'], label: 'Command palette', scope: 'Anywhere' },
  { keys: ['C'], label: 'Quick capture', scope: 'Anywhere' },
  { keys: ['G', 'T'], sequence: true, label: 'Go to Today', scope: 'Anywhere' },
  { keys: ['G', 'P'], sequence: true, label: 'Go to Plan', scope: 'Anywhere' },
  { keys: ['G', 'R'], sequence: true, label: 'Go to Practice', scope: 'Anywhere' },
  { keys: ['G', 'S'], sequence: true, label: 'Go to Progress', scope: 'Anywhere' },
  { keys: ['G', 'W'], sequence: true, label: 'Go to this week', scope: 'Anywhere' },
  { keys: ['G', 'L'], sequence: true, label: 'Go to the Library', scope: 'Anywhere' },
  { keys: ['?'], label: 'Show this sheet', scope: 'Anywhere' },
  { keys: ['Esc'], label: 'Close a dialog, sheet or the palette', scope: 'Anywhere' },
];
