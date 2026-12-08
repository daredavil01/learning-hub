// Merges every feature's palette commands and shortcut help with the global ones.
// Feature agents add commands in src/features/<area>/actions.ts; this file does not change.
import type { Hub } from '../hub.tsx';
import type { Command, ShortcutHelp } from './types.ts';
import { globalActions, globalShortcuts } from './global.ts';
import * as landing from '../../features/landing/actions.ts';
import * as today from '../../features/today/actions.ts';
import * as plan from '../../features/plan/actions.ts';
import * as practice from '../../features/practice/actions.ts';
import * as progress from '../../features/progress/actions.ts';
import * as about from '../../features/about/actions.ts';

type FeatureModule = { actions?: (hub: Hub) => Command[]; shortcuts?: ShortcutHelp[] };
const FEATURES: FeatureModule[] = [today, plan, practice, progress, landing, about];

export function allCommands(hub: Hub): Command[] {
  const out: Command[] = [];
  const seen = new Set<string>();
  for (const provider of [...FEATURES.map((f) => f.actions), globalActions]) {
    if (!provider) continue;
    try {
      for (const c of provider(hub)) {
        if (seen.has(c.id)) continue; // first provider wins
        seen.add(c.id);
        out.push(c);
      }
    } catch (err) {
      console.error('palette provider failed', err);
    }
  }
  return out;
}

export const allShortcuts = (): ShortcutHelp[] => [...globalShortcuts, ...FEATURES.flatMap((f) => f.shortcuts ?? [])];
