// Palette commands for About / Fork.
import type { PaletteProvider } from '../../app/palette/types.ts';

export const actions: PaletteProvider = (hub) => [
  { id: 'nav:about', title: 'About this plan', group: 'Go to', icon: 'info', keywords: 'creator author licence', run: ({ close }) => { close(); hub.actions.navigate({ name: 'about' }); } },
  { id: 'nav:fork', title: 'Make it yours (fork)', group: 'Go to', icon: 'fork', keywords: 'github fork copy deploy', run: ({ close }) => { close(); hub.actions.navigate({ name: 'fork' }); } },
];
