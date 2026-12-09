// Palette commands for the landing feature: home, try it (public), and re-running plan setup (workspace).
import type { PaletteProvider } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) =>
  hub.mode === 'public'
    ? [
        { id: 'nav:landing', title: 'Home', group: 'Go to', icon: 'home', keywords: 'landing start overview', run: ({ close }) => { close(); hub.actions.navigate({ name: 'landing' }); } },
        { id: 'landing:try', title: 'Try it free (no account)', group: 'Actions', icon: 'play', keywords: 'demo start begin track', suggested: true, run: () => hub.actions.startDemo({ onboarding: true }) },
      ]
    : [
        { id: 'landing:public', title: 'View the public landing page', group: 'Go to', icon: 'eye', keywords: 'home landing public site', run: ({ close }) => { close(); hub.actions.navigate('/?public'); } },
        { id: 'landing:setup', title: 'Run plan setup again', group: 'Actions', icon: 'calendar', keywords: 'onboarding start date hours race welcome', run: () => hub.actions.open('onboarding') },
      ];
