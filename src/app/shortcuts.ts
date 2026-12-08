// Keyboard layer. ⌘K / Ctrl K always opens the palette. Single-key shortcuts (C, /, ?, G then …) only fire
// when focus is not in a text field, no dialog is open, and Settings › "Single-key shortcuts" is on (WCAG 2.1.4).
//
// Feature screens add their own keys with useShortcut:
//   useShortcut('x', () => toggleSelected(), { enabled: !!selected });
//   useShortcut(['[', ']'], (e) => step(e.key === ']' ? 1 : -1));
// List them for the ? sheet by exporting `shortcuts: ShortcutHelp[]` from the feature's actions.ts.
import { useEffect, useRef } from 'react';
import { useHub } from './hub.tsx';

export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color'].includes(type);
  }
  return false;
}

const dialogOpen = () => !!document.querySelector('dialog[open]');

/** True when a single-key shortcut may fire for this event. */
export function singleKeyAllowed(e: KeyboardEvent, enabled: boolean): boolean {
  return enabled && !e.metaKey && !e.ctrlKey && !e.altKey && !e.defaultPrevented && !isTypingTarget(e.target) && !dialogOpen();
}

/** Register single-key shortcut(s) for a screen. Respects the user's setting and text fields. */
export function useShortcut(keys: string | string[], handler: (e: KeyboardEvent) => void, opts: { enabled?: boolean } = {}) {
  const { settings } = useHub();
  const fn = useRef(handler);
  fn.current = handler;
  const list = Array.isArray(keys) ? keys : [keys];
  const enabled = (opts.enabled ?? true) && settings.shortcuts;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (!singleKeyAllowed(e, true)) return;
      if (!list.includes(e.key) && !list.includes(e.key.toLowerCase())) return;
      e.preventDefault();
      fn.current(e);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [enabled, list.join('|')]);
}

/** The shell's global keys. */
export function useGlobalShortcuts() {
  const hub = useHub();
  const ref = useRef(hub);
  ref.current = hub;
  useEffect(() => {
    let g = 0; // time the G prefix was pressed
    const onKey = (e: KeyboardEvent) => {
      const h = ref.current;
      const a = h.actions;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (h.overlay === 'palette') a.close();
        else a.open('palette');
        return;
      }
      if (!singleKeyAllowed(e, h.settings.shortcuts)) return;
      const k = e.key.toLowerCase();
      if (Date.now() - g < 1200) {
        g = 0;
        const week = h.plan.phaseOf(h.today);
        const dest: Record<string, Parameters<typeof a.navigate>[0]> = {
          t: { name: 'today' }, p: { name: 'plan' }, r: { name: 'practice' }, i: { name: 'practice' }, s: { name: 'progress' }, o: { name: 'progress' },
          w: { name: 'week', week: week.id }, l: { name: 'library' }, j: { name: 'projects' },
        };
        if (dest[k]) { e.preventDefault(); a.navigate(dest[k]); }
        return;
      }
      if (k === 'g') { g = Date.now(); return; }
      if (e.key === '/' ) { e.preventDefault(); a.open('palette'); return; }
      if (e.key === '?') { e.preventDefault(); a.open('help'); return; }
      if (k === 'c') { e.preventDefault(); a.openCapture(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}
