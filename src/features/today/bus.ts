// Palette → Today screen commands. If Today is mounted it handles the command at once; otherwise the
// command waits here until TodayScreen mounts (the palette navigates to /today first).
export type TodayCmd = { type: 'focus'; taskId?: string; day?: number } | { type: 'catchup' } | { type: 'note' };

let pending: TodayCmd | null = null;
const listeners = new Set<(c: TodayCmd) => void>();

export function sendToday(cmd: TodayCmd) {
  if (listeners.size) listeners.forEach((l) => l(cmd));
  else pending = cmd;
}
export function onToday(fn: (c: TodayCmd) => void) {
  listeners.add(fn);
  if (pending) {
    const c = pending;
    pending = null;
    queueMicrotask(() => fn(c));
  }
  return () => { listeners.delete(fn); };
}
