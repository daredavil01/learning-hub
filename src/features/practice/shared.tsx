// Practice-wide hooks and small components: the deck for the current learner, scoped keyboard
// handling, the sub-navigation and week labels.
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useHub, type Hub } from '../../app/hub.tsx';
import { SubNav } from '../../app/router.tsx';
import { isTypingTarget } from '../../app/shortcuts.ts';
import { dayKey } from '../../lib/activity.ts';
import { buildDeck, summarize, type DeckCard, type DeckSummary } from './deck.ts';

export const learnerDay = (now: Date) => dayKey(now);

export function newPerDay(hub: Pick<Hub, 'get'>): number {
  const v = hub.get('setting', 'srs_new_per_day');
  return typeof v === 'number' && v >= 0 && v <= 20 ? v : 5;
}

/** Deck + today's summary for a hub. Pure function of the hub, so palette actions can use it too. */
export function deckFor(hub: Pick<Hub, 'data' | 'items' | 'now' | 'today' | 'plan' | 'settings' | 'get'>): { deck: DeckCard[]; summary: DeckSummary; today: string } {
  const today = learnerDay(hub.now);
  const start = hub.settings.startDate;
  const deck = buildDeck({
    data: hub.data, items: hub.items, today, planDay: hub.today,
    weekStart: (w) => hub.plan.phases.find((p) => p.id === w)?.start,
    legacyDate: start < today ? start : today,
  });
  return { deck, summary: summarize(deck, today, newPerDay(hub)), today };
}

export function useDeck() {
  const hub = useHub();
  return useMemo(() => deckFor(hub), [hub.data, hub.items, hub.today, hub.plan, hub.settings.startDate, learnerDay(hub.now)]);
}

export const weekLabel = (data: Hub['data'], id?: string) => {
  const w = id ? data.weeks.find((x) => x.id === id) : undefined;
  return w ? (w.number ? `Week ${w.number}` : w.title) : '';
};
/** "Week 3: RAG core", or just the title for unnumbered weeks ("Final days"). */
export const weekTitle = (data: Hub['data'], id?: string) => {
  const w = id ? data.weeks.find((x) => x.id === id) : undefined;
  return w ? (w.number ? `Week ${w.number}: ${w.title}` : w.title) : '';
};
export const weekShort = (data: Hub['data'], id?: string) => {
  const w = id ? data.weeks.find((x) => x.id === id) : undefined;
  return w ? w.short : '';
};

/**
 * Keys for a focused practice surface (review, quiz). Fires when single-key shortcuts are on, or always when
 * focus is inside `scope` (WCAG 2.1.4 allows keys that only work while the component has focus).
 * Ignores text fields, modifiers and open dialogs. Return true from the handler to claim the key.
 */
export function useScopedKeys(scope: RefObject<HTMLElement | null>, handler: (e: KeyboardEvent) => boolean | void, enabled = true) {
  const { settings } = useHub();
  const fn = useRef(handler);
  fn.current = handler;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.repeat) return;
      if (isTypingTarget(e.target)) return;
      if (document.querySelector('dialog[open]')) return;
      const inside = !!scope.current && scope.current.contains(document.activeElement);
      if (!settings.shortcuts && !inside) return;
      if (fn.current(e)) e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [enabled, settings.shortcuts]);
}

export function PracticeNav() {
  return (
    <SubNav label="Practice" items={[
      { to: { name: 'practice' }, label: 'Overview', match: ['quiz'] },
      { to: { name: 'review' }, label: 'Review' },
      { to: { name: 'stories' }, label: 'Stories' },
      { to: { name: 'dsa' }, label: 'DSA' },
      { to: { name: 'mocks' }, label: 'Mocks' },
    ]} />
  );
}

/** Polite live region text (announced on change). */
export function LiveRegion({ text }: { text: string }) {
  return <p className="visually-hidden" aria-live="polite" aria-atomic="true">{text}</p>;
}

/** Short weekday + date for a YYYY-MM-DD key, e.g. "Thu 10 Dec". */
export function fmtKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}
