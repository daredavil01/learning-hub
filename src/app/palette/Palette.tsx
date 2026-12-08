// Command palette (⌘K / Ctrl K / '/'): WAI-ARIA combobox + grouped listbox, fuzzy search (src/lib/fuzzy.ts),
// recents per device, and quick syntax: "d23" → go to day 23; "45m build" / "$2 openai" → capture it.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { search } from '../../lib/fuzzy.ts';
import { describeCapture, parseCapture } from '../../lib/capture.ts';
import { Dialog, Icon } from '../../ui/index.ts';
import { safeGet, safeSet, useHub } from '../hub.tsx';
import { allCommands } from './registry.ts';
import type { Command } from './types.ts';

const RECENT_KEY = 'ai60-palette-recent';
const readRecent = (): string[] => {
  try { return JSON.parse(safeGet(RECENT_KEY) || '[]'); } catch { return []; }
};

function highlight(text: string, idx: number[]): ReactNode {
  if (!idx.length) return text;
  const set = new Set(idx);
  const out: ReactNode[] = [];
  let run = '';
  let on = false;
  const flush = (k: number) => { if (run) out.push(on ? <mark key={k}>{run}</mark> : run); run = ''; };
  [...text].forEach((ch, i) => {
    if (set.has(i) !== on) { flush(i); on = set.has(i); }
    run += ch;
  });
  flush(text.length);
  return out;
}

export function Palette() {
  const hub = useHub();
  const { actions, plan, today, data } = hub;
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const commands = useMemo(() => allCommands(hub), [hub.items, hub.mode, hub.settings, hub.today]);
  const recent = useMemo(readRecent, []);

  const results = useMemo(() => {
    const synthetic: { item: Command; idx: number[] }[] = [];
    const t = q.trim();
    const dm = t.match(/^(?:d|day\s*)(\d{1,3})$/i);
    if (dm) {
      const d = Math.max(1, Math.min(plan.days, Number(dm[1])));
      synthetic.push({ idx: [], item: { id: `quick:day`, title: `Go to day ${d} · ${plan.fmtLong(d)}`, group: 'Quick', icon: 'calendar', run: ({ close }) => { close(); actions.navigate({ name: 'today', day: d }); } } });
    }
    const cap = parseCapture(t.replace(/^(log|capture)\s+/i, ''), data.copy.budget_providers);
    if (cap.kind === 'hours' || cap.kind === 'spend') {
      synthetic.push({ idx: [], item: { id: 'quick:capture', title: describeCapture(cap, today), group: 'Quick', icon: cap.kind === 'spend' ? 'dollar' : 'clock', hint: 'Enter', run: ({ close }) => { close(); actions.openCapture(t); } } });
    }
    if (!t) {
      const byId = new Map(commands.map((c) => [c.id, c]));
      const rec = recent.map((id) => byId.get(id)).filter(Boolean).slice(0, 5).map((c) => ({ item: { ...c!, group: 'Recent' }, idx: [] as number[] }));
      const sug = commands.filter((c) => c.suggested && !recent.slice(0, 5).includes(c.id)).map((c) => ({ item: { ...c, group: 'Suggested' }, idx: [] as number[] }));
      const go = commands.filter((c) => c.group === 'Go to' && !c.suggested).map((c) => ({ item: c, idx: [] as number[] }));
      return [...rec, ...sug, ...go];
    }
    const boost = (c: Command) => {
      const i = recent.indexOf(c.id);
      return i < 0 ? 0 : Math.max(0, 8 - i * 1.5);
    };
    return [...synthetic, ...search(commands, t, boost, 60)];
  }, [q, commands, recent]);

  // Group in first-seen order, keeping rank order inside each group.
  const groups: [string, { item: Command; idx: number[]; i: number }[]][] = [];
  let n = 0;
  const flat: Command[] = [];
  for (const r of results) {
    let g = groups.find(([name]) => name === r.item.group);
    if (!g) { g = [r.item.group, []]; groups.push(g); }
    g[1].push({ ...r, i: 0 });
  }
  for (const [, rows] of groups) for (const r of rows) { r.i = n++; flat.push(r.item); }
  const cur = Math.min(active, Math.max(0, flat.length - 1));

  const run = (c: Command | undefined) => {
    if (!c) return;
    safeSet(RECENT_KEY, JSON.stringify([c.id, ...recent.filter((x) => x !== c.id)].slice(0, 12)));
    c.run({ hub, close: () => actions.close() });
  };
  const move = (to: number) => {
    const i = (to + flat.length) % Math.max(1, flat.length);
    setActive(i);
    listRef.current?.querySelector(`#pal-opt-${i}`)?.scrollIntoView({ block: 'nearest' });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(cur + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(cur - 1); }
    else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); move(0); }
    else if (e.key === 'End' && e.ctrlKey) { e.preventDefault(); move(flat.length - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); run(flat[cur]); }
  };

  return (
    <Dialog open onClose={() => actions.close()} title="Search and commands" hideTitle className="palette" size="md" initialFocus="#pal-input">
      <div className="pal-search">
        <Icon name="search" size={18} />
        <input id="pal-input" className="pal-input" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list"
          aria-activedescendant={flat.length ? `pal-opt-${cur}` : undefined} aria-label="Search pages, weeks, resources and actions"
          placeholder="Search or type a command (d23, 45m build, $2 openai)…" autoComplete="off" spellCheck={false}
          value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey} />
      </div>
      <ul id="pal-list" ref={listRef} role="listbox" aria-label="Results" className="pal-list">
        {groups.map(([name, rows]) => (
          <li key={name} role="presentation">
            <ul role="group" aria-labelledby={`pal-g-${name}`} className="pal-group">
              <li role="presentation" id={`pal-g-${name}`} className="pal-group-label eyebrow">{name}</li>
              {rows.map((r) => (
                <li key={r.item.id + r.i} id={`pal-opt-${r.i}`} role="option" aria-selected={r.i === cur} className="pal-opt"
                  onMouseMove={() => r.i !== cur && setActive(r.i)} onClick={() => run(r.item)}>
                  {r.item.icon && <Icon name={r.item.icon} size={16} />}
                  <span className="pal-title">{highlight(r.item.title, r.idx)}</span>
                  {r.item.hint && <span className="pal-hint">{r.item.hint}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {!flat.length && <p className="pal-empty" role="status">No match for “{q}”. Try a week (w3), a day (d17) or a resource name.</p>}
      <p className="pal-foot hint" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Enter</kbd> run · <kbd>Esc</kbd> close</p>
    </Dialog>
  );
}
