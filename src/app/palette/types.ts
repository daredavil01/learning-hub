// Command palette contract. Each src/features/<area>/actions.ts exports `actions: PaletteProvider`
// (and optionally `shortcuts: ShortcutHelp[]` for the ? sheet); the registry merges them with the
// global actions on every open. Providers are plain functions of the hub, so they can be dynamic
// (weeks, resources, today's blocks …).
import type { IconName } from '../../ui/Icon.tsx';
import type { Hub } from '../hub.tsx';

export type CommandContext = { hub: Hub; close: () => void };

export type Command = {
  /** Stable id, used for "recent" ranking: 'nav:today', 'week:w3', 'res:karpathy-llm'. */
  id: string;
  /** What is matched and shown. */
  title: string;
  /** Section heading: 'Go to', 'Actions', 'Weeks', 'Resources', … ('Suggested' shows on an empty query). */
  group: string;
  /** Extra match text (weighted lower than the title). */
  keywords?: string;
  /** Right-hand hint: a shortcut ('G T') or a state ('Done', '3 due'). */
  hint?: string;
  icon?: IconName;
  /** Shown on an empty query (in the Suggested section). */
  suggested?: boolean;
  /** Run it. Call ctx.close() unless the command opens something that replaces the palette. */
  run: (ctx: CommandContext) => void;
};

export type PaletteProvider = (hub: Hub) => Command[];

/** One row in the keyboard-shortcut sheet. */
export type ShortcutHelp = { keys: string[]; sequence?: boolean; label: string; scope: string };
