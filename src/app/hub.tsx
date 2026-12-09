// The hub context: content, mode, progress items, settings, plan, the current day and every write action.
// Screens call useHub(); nothing is prop-drilled. See docs/redesign/handoff.md for the full API.
//
// Writes are optimistic: the item map changes at once, the store write follows, and a rejected write is
// reverted with an error toast (notes and retros are not reverted: the text stays where it is).
// In public mode every write action first asks "Track this?" (try the demo, or sign in) and then runs.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import type { Roadmap } from '../lib/roadmap.ts';
import { createPlan, toIso, type Plan, type Track } from '../lib/plan.ts';
import { dsaCount, isDone, itemKey, localStore, newId, noteText, readLocalItems, splitKey, stamp, supabase, supabaseStore, type Items, type Kind, type Store } from '../lib/store.ts';
import { appendLine } from '../lib/capture.ts';
import type { Route } from '../lib/router.ts';
import { useToast, type ToastOptions } from '../ui/Toast.tsx';
import { useRouter, type NavigateOptions, type To } from './router.tsx';

export type Mode = 'public' | 'demo' | 'user';
export type Theme = 'light' | 'dark' | 'system';
export type Celebrate = 'on' | 'quiet' | 'off';
export type Overlay = 'signin' | 'reset' | 'settings' | 'palette' | 'capture' | 'help' | 'import' | 'onboarding' | 'gate';

export type HubSettings = {
  startDate: string; // YYYY-MM-DD, day 1
  skipRace: boolean;
  displayName: string;
  celebrate: Celebrate;
  shortcuts: boolean; // single-key shortcuts (C, /, ?, G …); ⌘K always works
  onboarded: boolean;
  /** Hours the learner has per weekday / weekend day (onboarding, Settings); null = not said. Sets expectations only. */
  hoursWeekday: number | null;
  hoursWeekend: number | null;
};

export type HubActions = {
  navigate: (to: To, opts?: NavigateOptions) => void;
  /** Upsert one progress row. `revert: false` keeps the optimistic value if the store rejects it (text). */
  set: (kind: Kind, id: string, value: unknown, opts?: { revert?: boolean }) => void;
  remove: (kind: Kind, id: string) => void;
  /** Upsert many rows in one store call (used by the demo → account import). Reverted together on failure. */
  setMany: (rows: [Kind, string, unknown][]) => void;
  /** Delete many rows in one store call (Undo of a bulk write). Reverted together on failure. */
  removeMany: (rows: [Kind, string][]) => void;
  /** Toggle a done-able item (task, resource, checkpoint, deliverable, mock): writes { at } or removes. */
  toggle: (kind: Kind, id: string, on?: boolean) => void;
  /** Replace the note for a plan day (string value; empty removes). Never reverted. */
  setNote: (day: number, text: string) => void;
  /** Append one line to a plan day's note. */
  appendNote: (day: number, line: string) => void;
  /** Append an hours entry ({ track, h, day, at, src? }). Returns the new id (for Undo). */
  addHours: (track: Track, hours: number, opts?: { day?: number; src?: string }) => string;
  /** Append a spend entry ({ prov, amt, note, day, at }). Returns the new id. */
  addSpend: (entry: { prov: string; amt: number; note?: string; day?: number }) => string;
  /** Set a DSA topic counter (0 removes). */
  setDsa: (id: string, n: number) => void;
  /** Setting rows (kind 'setting'). undefined removes. */
  setSetting: (name: string, value: unknown) => void;
  setTheme: (t: Theme) => void;
  /** Run `fn` now in demo/user mode; in public mode ask "Track this?" first and run it after. */
  requireWorkspace: (fn: () => void) => void;
  /** Enter demo mode. `onboarding` opens the 3-step onboarding when not done yet. */
  startDemo: (opts?: { onboarding?: boolean; then?: () => void }) => void;
  signOut: () => void;
  open: (o: Overlay) => void;
  /** Close the open overlay. A write waiting on "Track this?" is dropped unless keepPending (sign-in succeeded). */
  close: (opts?: { keepPending?: boolean }) => void;
  openCapture: (prefill?: string) => void;
  toast: (message: string, options?: ToastOptions) => void;
};

export type Hub = {
  data: Roadmap;
  mode: Mode;
  /** False until the first load of progress finished (or immediately in public mode). */
  ready: boolean;
  user: User | null;
  items: Items;
  settings: HubSettings;
  plan: Plan;
  /** Now (refreshed every minute and on focus). */
  now: Date;
  /** Plan day for today, clamped to 1..days. */
  today: number;
  /** Unclamped plan day: < 1 before the start, > days after the end. */
  dayIndex: number;
  status: 'before' | 'during' | 'after';
  theme: Theme;
  route: Route;
  overlay: Overlay | null;
  capturePrefill: string;
  /** Raw value of one row. */
  get: (kind: Kind, id: string) => unknown;
  /** isDone() of one row (accepts v0 `true` and v1 `{ at }`). */
  isOn: (kind: Kind, id: string) => boolean;
  /** All rows of a kind as [id, value], in key order. */
  list: <T = unknown>(kind: Kind) => [string, T][];
  hoursByTrack: Record<Track, number>;
  hoursTotal: number;
  /** Blocks done on a plan day. */
  dayDone: (day: number) => number;
  actions: HubActions;
};

const Ctx = createContext<Hub | null>(null);
export function useHub(): Hub {
  const h = useContext(Ctx);
  if (!h) throw new Error('useHub outside <HubProvider>');
  return h;
}

export const MODE_KEY = 'ai60-mode';
export const THEME_KEY = 'ai60-theme';
const IMPORT_KEY = 'ai60-import-asked';
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export const safeGet = (k: string) => {
  try { return localStorage.getItem(k); } catch { return null; }
};
export const safeSet = (k: string, v: string | null) => {
  try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage blocked */ }
};

export function applyTheme(t: Theme) {
  const d = document.documentElement;
  if (t === 'system') delete d.dataset.theme;
  else d.dataset.theme = t;
}

export function HubProvider({ data, builtAt, children }: { data: Roadmap; builtAt: string; children: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('public');
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [items, setItemsState] = useState<Items>({});
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [capturePrefill, setCapturePrefill] = useState('');
  const [theme, setThemeState] = useState<Theme>('system');
  // First render uses the build time so server HTML and hydration match; the real clock follows at once.
  const [now, setNow] = useState(() => new Date(builtAt));

  const itemsRef = useRef<Items>({});
  const store = useRef<Store | null>(null);
  const loadSeq = useRef(0);
  const userId = useRef<string | null | undefined>(undefined);
  const pending = useRef<(() => void) | null>(null);
  const modeRef = useRef<Mode>('public');
  modeRef.current = mode;

  const setItems = (next: Items) => {
    itemsRef.current = next;
    setItemsState(next);
  };
  const apply = (key: string, value: unknown) => {
    const next = { ...itemsRef.current };
    if (value === undefined) delete next[key];
    else next[key] = value;
    setItems(next);
  };

  // ── storage modes ─────────────────────────────────────────────────────────────────────────────
  const load = (s: Store, after?: (loaded: Items) => void) => {
    const seq = ++loadSeq.current;
    store.current = s;
    setReady(false);
    setItems({});
    s.load().then(
      (loaded) => {
        if (seq !== loadSeq.current) return;
        setItems(loaded);
        setReady(true);
        after?.(loaded);
        const run = pending.current;
        pending.current = null;
        run?.();
      },
      (err) => {
        console.error(err);
        setReady(true);
        // PGRST205: the table is not there yet (migration not run on this Supabase project).
        toast(
          err?.code === 'PGRST205'
            ? 'Progress storage is not set up yet: run the migrations in supabase/migrations in the Supabase SQL editor, then reload.'
            : "Couldn't load your progress. Reload to try again.",
          { tone: 'error', duration: 20000 },
        );
      },
    );
  };
  const enterPublic = () => {
    loadSeq.current++;
    store.current = null;
    setItems({});
    setMode('public');
    setUser(null);
    setReady(true);
    delete document.documentElement.dataset.workspace;
  };
  const enterDemo = (after?: (loaded: Items) => void) => {
    safeSet(MODE_KEY, 'demo');
    setMode('demo');
    setUser(null);
    document.documentElement.dataset.workspace = '';
    load(localStore(), after);
  };
  const enterUser = (u: User) => {
    const wasDemo = safeGet(MODE_KEY) === 'demo' || modeRef.current === 'demo';
    safeSet(MODE_KEY, null);
    setMode('user');
    setUser(u);
    document.documentElement.dataset.workspace = '';
    load(supabaseStore(supabase!, u.id), (loaded) => {
      // Demo → account: offer to copy rows saved in this browser that the account does not have yet.
      const local = readLocalItems();
      const fresh = Object.keys(local).filter((k) => !(k in loaded));
      if (fresh.length && (wasDemo || safeGet(`${IMPORT_KEY}:${u.id}`) === null)) setOverlay('import');
    });
  };

  useIsoLayoutEffect(() => {
    const t = safeGet(THEME_KEY);
    setThemeState(t === 'light' || t === 'dark' ? t : 'system');
    const demoSaved = safeGet(MODE_KEY) === 'demo';
    if (demoSaved) enterDemo();
    if (!supabase) {
      if (!demoSaved) setReady(true);
      return;
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setOverlay('reset');
      const id = session?.user.id ?? null;
      if (id === userId.current) return; // token refresh, same user
      userId.current = id;
      // Supabase warns against calling it from inside this callback, so defer.
      setTimeout(() => {
        if (session) enterUser(session.user);
        else if (safeGet(MODE_KEY) === 'demo') { if (modeRef.current !== 'demo') enterDemo(); }
        else enterPublic();
      }, 0);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Keep "now" fresh: once a minute and whenever the tab comes back.
  useEffect(() => {
    const tick = () => setNow((prev) => {
      const n = new Date();
      return toIso(n) === toIso(prev) && n.getHours() === prev.getHours() ? prev : n;
    });
    setNow(new Date());
    const t = setInterval(tick, 60_000);
    addEventListener('focus', tick);
    return () => { clearInterval(t); removeEventListener('focus', tick); };
  }, []);

  // Workspace users don't see the landing page (unless they asked for it with ?public).
  useEffect(() => {
    if (mode !== 'public' && router.route.name === 'landing' && !router.search.has('public')) router.navigate({ name: 'today' }, { replace: true });
  }, [mode, router.route.name]);

  // ── settings and plan ─────────────────────────────────────────────────────────────────────────
  const setting = (name: string) => items[itemKey('setting', name)];
  const savedStart = setting('start_date');
  const celebrate = setting('celebrate');
  const settings: HubSettings = {
    startDate: typeof savedStart === 'string' && ISO.test(savedStart) ? savedStart
      : mode !== 'public' && !hasProgress(items) ? toIso(now) : data.meta.start_date,
    skipRace: setting('skip_race') === true,
    displayName: typeof setting('display_name') === 'string' ? (setting('display_name') as string) : '',
    celebrate: celebrate === 'quiet' || celebrate === 'off' ? celebrate : 'on',
    shortcuts: setting('shortcuts') !== false,
    onboarded: !!setting('onboarded'),
    hoursWeekday: typeof setting('hours_weekday') === 'number' ? (setting('hours_weekday') as number) : null,
    hoursWeekend: typeof setting('hours_weekend') === 'number' ? (setting('hours_weekend') as number) : null,
  };
  const plan = useMemo(() => createPlan(data, settings), [data, settings.startDate, settings.skipRace]);
  const dayIndex = plan.dayIndex(now);
  const today = plan.dayFor(now);
  const status = plan.status(now);

  // ── writes ────────────────────────────────────────────────────────────────────────────────────
  // A fresh workspace without a saved start date runs from today. Pin that date with the first real
  // progress row, so it does not fall back to meta.start_date once progress exists (see hasProgress).
  const pinStart = (kind: Kind) => {
    if (modeRef.current === 'public' || kind === 'setting') return;
    const it = itemsRef.current;
    if (it[itemKey('setting', 'start_date')] === undefined && !hasProgress(it)) write('setting', 'start_date', toIso(new Date()));
  };
  const write = (kind: Kind, id: string, value: unknown, revert = true) => {
    if (value !== undefined) pinStart(kind);
    const k = itemKey(kind, id);
    const prev = itemsRef.current[k];
    apply(k, value);
    const s = store.current;
    if (!s) return;
    (value === undefined ? s.remove(kind, id) : s.set(kind, id, value)).catch((err) => {
      console.error(err);
      toast("Couldn't save your last change. Check your connection and try again.", { tone: 'error' });
      if (revert) apply(k, prev);
    });
  };

  const requireWorkspace = useCallback((fn: () => void) => {
    if (modeRef.current !== 'public') fn();
    else {
      pending.current = fn;
      setOverlay('gate');
    }
  }, []);
  const gated = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => requireWorkspace(() => fn(...a));

  const dayFor = (d?: number) => d ?? plan.dayFor(new Date());

  const actions: HubActions = {
    navigate: router.navigate,
    set: gated((kind: Kind, id: string, value: unknown, opts?: { revert?: boolean }) => write(kind, id, value, opts?.revert ?? true)),
    remove: gated((kind: Kind, id: string) => write(kind, id, undefined)),
    setMany: gated((rows: [Kind, string, unknown][]) => {
      if (!rows.some(([k, id]) => k === 'setting' && id === 'start_date')) { const first = rows.find(([k]) => k !== 'setting'); if (first) pinStart(first[0]); }
      const before = itemsRef.current;
      const next = { ...before };
      for (const [k, id, v] of rows) next[itemKey(k, id)] = v;
      setItems(next);
      store.current?.setMany(rows).catch((err) => {
        console.error(err);
        toast("Couldn't copy your demo progress. Try again from Settings.", { tone: 'error' });
        setItems(before);
      });
    }),
    removeMany: gated((rows: [Kind, string][]) => {
      const before = itemsRef.current;
      const next = { ...before };
      for (const [k, id] of rows) delete next[itemKey(k, id)];
      setItems(next);
      store.current?.removeMany(rows).catch((err) => {
        console.error(err);
        toast("Couldn't save your last change. Check your connection and try again.", { tone: 'error' });
        setItems(before);
      });
    }),
    toggle: gated((kind: Kind, id: string, on?: boolean) => {
      const next = on ?? !isDone(itemsRef.current[itemKey(kind, id)]);
      write(kind, id, next ? stamp() : undefined);
    }),
    setNote: gated((day: number, text: string) => write('note', String(day), text.trim() ? text : undefined, false)),
    appendNote: gated((day: number, line: string) => {
      const cur = noteText(itemsRef.current[itemKey('note', String(day))]);
      write('note', String(day), appendLine(cur, line), false);
    }),
    addHours: (track, hours, opts = {}) => {
      const id = newId();
      requireWorkspace(() => write('hours', id, stamp({ track, h: Math.round(hours * 1000) / 1000, day: dayFor(opts.day), ...(opts.src ? { src: opts.src } : {}) })));
      return id;
    },
    addSpend: (e) => {
      const id = newId();
      requireWorkspace(() => write('spend', id, stamp({ prov: e.prov, amt: Math.round(e.amt * 100) / 100, note: (e.note ?? '').trim(), day: dayFor(e.day) })));
      return id;
    },
    setDsa: gated((id: string, n: number) => write('dsa', id, n > 0 ? Math.round(n) : undefined)),
    setSetting: gated((name: string, value: unknown) => write('setting', name, value)),
    setTheme: (t) => {
      applyTheme(t);
      safeSet(THEME_KEY, t === 'system' ? null : t);
      setThemeState(t);
    },
    requireWorkspace,
    startDemo: (opts = {}) => {
      setOverlay(null);
      enterDemo((loaded) => {
        if (opts.onboarding && !loaded[itemKey('setting', 'onboarded')]) setOverlay('onboarding');
        opts.then?.();
      });
    },
    signOut: () => {
      setOverlay(null);
      if (modeRef.current === 'user') supabase?.auth.signOut();
      else {
        safeSet(MODE_KEY, null);
        enterPublic();
      }
      router.navigate({ name: 'landing' });
    },
    open: (o) => setOverlay(o),
    close: (opts) => {
      setOverlay(null);
      if (!opts?.keepPending) pending.current = null;
    },
    openCapture: (prefill = '') => {
      setCapturePrefill(prefill);
      setOverlay('capture');
    },
    toast,
  };

  // ── derived ───────────────────────────────────────────────────────────────────────────────────
  const hoursByTrack: Record<Track, number> = { learn: 0, build: 0, interview: 0 };
  for (const [k, v] of Object.entries(items)) {
    if (!k.startsWith('hours:')) continue;
    const e = v as { track?: Track; h?: number };
    if (e?.track && e.track in hoursByTrack) hoursByTrack[e.track] += Number(e.h) || 0;
  }

  const hub: Hub = {
    data, mode, ready, user, items, settings, plan, now, today, dayIndex, status, theme,
    route: router.route, overlay, capturePrefill,
    get: (kind, id) => items[itemKey(kind, id)],
    isOn: (kind, id) => isDone(items[itemKey(kind, id)]),
    list: <T,>(kind: Kind) => Object.entries(items)
      .filter(([k]) => k.startsWith(`${kind}:`))
      .map(([k, v]) => [splitKey(k)[1], v as T] as [string, T])
      .sort((a, b) => a[0].localeCompare(b[0])),
    hoursByTrack,
    hoursTotal: hoursByTrack.learn + hoursByTrack.build + hoursByTrack.interview,
    dayDone: (d) => (plan.tasksByDay[d] ?? []).filter((t) => isDone(items[itemKey('task', t.id)])).length,
    actions,
  };

  return <Ctx.Provider value={hub}>{children}</Ctx.Provider>;
}

/**
 * Does this item map hold real progress (anything but settings and milestones)? Workspaces with progress
 * but no saved start date predate per-user start dates and keep meta.start_date; fresh ones start today.
 */
export const hasProgress = (items: Items) => Object.keys(items).some((k) => !k.startsWith('setting:') && !k.startsWith('milestone:'));

/** Demo → account import: rows in this browser that the account does not have. */
export function importableRows(account: Items): [Kind, string, unknown][] {
  const local = readLocalItems();
  return Object.entries(local)
    .filter(([k]) => !(k in account))
    .map(([k, v]) => {
      const [kind, id] = splitKey(k);
      return [kind, id, v];
    });
}
export const markImportAsked = (uid: string) => safeSet(`${IMPORT_KEY}:${uid}`, '1');
export { dsaCount, noteText, isDone };
