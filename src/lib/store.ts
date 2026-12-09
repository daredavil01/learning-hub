// Where per-user progress lives: localStorage in demo mode, Supabase when signed in.
// Both keep the same flat map of `${kind}:${itemId}` → JSON value, one entry per checkbox, note, story, etc.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Adding a kind? Also add it to the check constraint in a new supabase/migrations file.
export type Kind =
  | 'task' | 'resource' | 'checkpoint' | 'deliverable' | 'mock' | 'dsa'
  | 'flashcard' | 'note' | 'star' | 'spend' | 'hours' | 'setting'
  | 'card' | 'quiz' | 'retro' | 'milestone' | 'plan' | 'rubric' | 'project';
export const KINDS: readonly Kind[] = [
  'task', 'resource', 'checkpoint', 'deliverable', 'mock', 'dsa', 'flashcard', 'note', 'star', 'spend', 'hours', 'setting',
  'card', 'quiz', 'retro', 'milestone', 'plan', 'rubric', 'project',
];
export type Items = Record<string, unknown>;
export const itemKey = (kind: Kind, id: string) => `${kind}:${id}`;
/** Split `kind:item_id` (item ids may contain ':'). */
export const splitKey = (key: string): [Kind, string] => {
  const i = key.indexOf(':');
  return [key.slice(0, i) as Kind, key.slice(i + 1)];
};

// ── Readers that accept both the v0 and v1 value shapes. ───────────────────────────────────────────
/** Toggle kinds: v0 stored `true`, v1 stores `{ at }`. `{ skipped: true }` and `{ reading: true }` are not done. */
export const isDone = (v: unknown) =>
  !!v && !(typeof v === 'object' && ((v as { skipped?: boolean }).skipped || (v as { reading?: boolean }).reading));
/** When a toggle was set, if known (v1 `{ at }` values only). */
export const doneAt = (v: unknown): string | undefined =>
  v && typeof v === 'object' && typeof (v as { at?: unknown }).at === 'string' ? (v as { at: string }).at : undefined;
/** Notes: a string (v0 and v1). A `{ text }` object is accepted for forward compatibility. */
export const noteText = (v: unknown) => (typeof v === 'string' ? v : (v as { text?: string } | undefined)?.text ?? '');
/** DSA counters: a number (v0) or `{ n }`. */
export const dsaCount = (v: unknown) => (typeof v === 'number' ? v : Number((v as { n?: number } | undefined)?.n) || 0);
/** New event-like value: `{ ...extra, at: ISO }`. */
export const stamp = <T extends object>(extra: T = {} as T) => ({ ...extra, at: new Date().toISOString() });
/** Time-ordered random id for append-only kinds (hours, spend, quiz attempts, plan changes). */
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export interface Store {
  load(): Promise<Items>;
  set(kind: Kind, id: string, value: unknown): Promise<void>;
  remove(kind: Kind, id: string): Promise<void>;
  /** Write many rows at once (demo → account import). */
  setMany(rows: [Kind, string, unknown][]): Promise<void>;
  /** Delete many rows at once (Undo of a bulk write). */
  removeMany(rows: [Kind, string][]): Promise<void>;
}

export const LOCAL_KEY = 'ai60-hub-progress';
/** Rows saved by demo mode in this browser (empty when storage is blocked). */
export function readLocalItems(): Items {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
  } catch {
    return {};
  }
}

// `?? {}` lets `node --test` import this file (no Vite env there).
const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
const url = env.PUBLIC_SUPABASE_URL;
const publishableKey = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// null when the env vars are missing (e.g. a fork without Supabase): the app then offers demo mode only.
export const supabase: SupabaseClient | null =
  url && publishableKey ? createClient(url, publishableKey, { auth: { flowType: 'pkce' } }) : null;

export function localStore(): Store {
  const read = readLocalItems;
  const update = (fn: (items: Items) => void) => {
    const items = read();
    fn(items);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
  };
  return {
    load: async () => read(),
    set: async (kind, id, value) => update((items) => { items[itemKey(kind, id)] = value; }),
    remove: async (kind, id) => update((items) => { delete items[itemKey(kind, id)]; }),
    setMany: async (rows) => update((items) => { for (const [k, id, v] of rows) items[itemKey(k, id)] = v; }),
    removeMany: async (rows) => update((items) => { for (const [k, id] of rows) delete items[itemKey(k, id)]; }),
  };
}

const PAGE = 1000; // PostgREST's default max rows per request

export function supabaseStore(client: SupabaseClient, userId: string): Store {
  return {
    async load() {
      const items: Items = {};
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await client
          .from('progress')
          .select('kind,item_id,value')
          .order('kind')
          .order('item_id')
          .range(from, from + PAGE - 1);
        if (error) throw error;
        for (const row of data) items[`${row.kind}:${row.item_id}`] = row.value;
        if (data.length < PAGE) return items;
      }
    },
    async set(kind, id, value) {
      const { error } = await client
        .from('progress')
        .upsert({ user_id: userId, kind, item_id: id, value, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async remove(kind, id) {
      const { error } = await client.from('progress').delete().match({ user_id: userId, kind, item_id: id });
      if (error) throw error;
    },
    async setMany(rows) {
      const at = new Date().toISOString();
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500).map(([kind, item_id, value]) => ({ user_id: userId, kind, item_id, value, updated_at: at }));
        const { error } = await client.from('progress').upsert(chunk);
        if (error) throw error;
      }
    },
    async removeMany(rows) {
      const byKind = new Map<Kind, string[]>();
      for (const [kind, id] of rows) byKind.set(kind, [...(byKind.get(kind) ?? []), id]);
      for (const [kind, ids] of byKind) {
        for (let i = 0; i < ids.length; i += 200) {
          const { error } = await client.from('progress').delete().eq('user_id', userId).eq('kind', kind).in('item_id', ids.slice(i, i + 200));
          if (error) throw error;
        }
      }
    },
  };
}
