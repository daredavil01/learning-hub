// Palette commands for the landing feature.
import type { PaletteProvider } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) =>
  hub.mode === 'public'
    ? [{ id: 'nav:landing', title: 'Home', group: 'Go to', icon: 'home', keywords: 'landing start', run: ({ close }) => { close(); hub.actions.navigate({ name: 'landing' }); } }]
    : [];
