// Plan › Library: every resource, searchable and filterable (filters live in the URL query so a view is
// a shareable link), list or cards, done / reading toggles; the 2026 changes; the costs table.
// Licence rule: `license: link-only` resources are only ever linked, never quoted.
import { useEffect, useMemo, useState } from 'react';
import { safeGet, safeSet, useHub } from '../../app/hub.tsx';
import { Link, useRouter } from '../../app/router.tsx';
import type { Resource } from '../../lib/roadmap.ts';
import { Badge, Button, Checkbox, EmptyState, Icon, ProgressBar, Tabs } from '../../ui/index.ts';
import {
  cap, CATEGORIES, currentDay, ecosystemByWeek, filterResources, isPersonal, PRIORITIES, PRIORITY_LABEL, readingSet, resourceType,
  type LibFilter, type LibStatus,
} from './model.ts';
import { PlanNav, PriorityBadge, ResourceTitle, useReading } from './parts.tsx';

const LAYOUT_KEY = 'ai60-res-view';
const VIEWS = ['resources', 'changes', 'costs'] as const;
type View = (typeof VIEWS)[number];

export function LibraryScreen() {
  const hub = useHub();
  const { data } = hub;
  const { search, setSearch } = useRouter();
  const view: View = (VIEWS as readonly string[]).includes(search.get('view') ?? '') ? (search.get('view') as View) : 'resources';
  const done = data.resources.filter((r) => hub.isOn('resource', r.id)).length;

  return (
    <div className="stack-lg plan">
      <PlanNav />
      <header className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">Plan · {data.resources.length} resources · links to their authors</p>
          <h1>Library</h1>
          <p className="lede">Finish the Must items each week; use the rest as references.{isPersonal(hub) && ` ${done} of ${data.resources.length} done.`}</p>
        </div>
        {isPersonal(hub) && <div className="plan-lib-progress"><ProgressBar value={done / data.resources.length} label="Resources done" track="learn" /></div>}
      </header>
      <Tabs label="Library view" value={view} onChange={(id) => setSearch({ view: id === 'resources' ? null : id })}
        tabs={[
          { id: 'resources', label: 'Resources', count: data.resources.length },
          { id: 'changes', label: '2026 changes', count: data.ecosystem.length },
          { id: 'costs', label: 'Costs', count: data.costs.length },
        ]}>
        {(id) => (id === 'changes' ? <Changes /> : id === 'costs' ? <Costs /> : <Resources />)}
      </Tabs>
    </div>
  );
}

function Resources() {
  const hub = useHub();
  const { data } = hub;
  const { search, setSearch } = useRouter();
  const personal = isPersonal(hub);
  const cur = currentDay(hub);
  const defaultWeek = cur ? hub.plan.phaseOf(cur).id : 'all';
  const f: LibFilter = {
    q: search.get('q') ?? '',
    week: search.get('week') ?? defaultWeek,
    type: search.get('type') ?? 'all',
    prio: search.get('prio') ?? 'all',
    status: (['todo', 'reading', 'done'].includes(search.get('status') ?? '') ? search.get('status') : 'all') as LibStatus,
  };
  const [layout, setLayout] = useState<'list' | 'cards'>('list');
  useEffect(() => { if (safeGet(LAYOUT_KEY) === 'cards') setLayout('cards'); }, []);
  const pick = (v: 'list' | 'cards') => { setLayout(v); safeSet(LAYOUT_KEY, v); };
  const reading = readingSet(hub);
  const list = filterResources(data, f, (id) => hub.isOn('resource', id), reading);
  const weeks = data.weeks.filter((w) => data.resources.some((r) => r.week === w.id));
  const weekShort = new Map(data.weeks.map((w) => [w.id, w.short]));
  const set = (k: keyof LibFilter, v: string) => setSearch({ [k]: k === 'week' ? (v === defaultWeek ? null : v) : v === 'all' || !v ? null : v });
  const active = !!f.q || f.week !== 'all' || f.type !== 'all' || f.prio !== 'all' || f.status !== 'all';
  const clear = () => setSearch({ q: null, week: defaultWeek === 'all' ? null : 'all', type: null, prio: null, status: null });
  const groups = f.week === 'all'
    ? weeks.map((w) => ({ w, items: list.filter((r) => r.week === w.id) })).filter((g) => g.items.length)
    : [{ w: undefined, items: list }];

  return (
    <div className="stack">
      <div className="plan-lib-tools" role="search">
        <label className="plan-search">
          <Icon name="search" size={16} />
          <span className="visually-hidden">Search resources</span>
          <input type="search" className="input" value={f.q} placeholder={`Search ${data.resources.length} resources`} onChange={(e) => set('q', e.target.value)} />
        </label>
        <div className="plan-filters">
          <label className="plan-filter"><span>Week</span>
            <select className="select" value={f.week} onChange={(e) => set('week', e.target.value)}>
              <option value="all">All weeks</option>
              {weeks.map((w) => <option key={w.id} value={w.id}>{w.number ? `Week ${w.number}` : w.title}</option>)}
            </select>
          </label>
          <label className="plan-filter"><span>Type</span>
            <select className="select" value={f.type} onChange={(e) => set('type', e.target.value)}>
              <option value="all">All types</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{cap(c)}</option>)}
            </select>
          </label>
          <label className="plan-filter"><span>Priority</span>
            <select className="select" value={f.prio} onChange={(e) => set('prio', e.target.value)}>
              <option value="all">Any priority</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
            </select>
          </label>
          {personal && (
            <label className="plan-filter"><span>Status</span>
              <select className="select" value={f.status} onChange={(e) => set('status', e.target.value)}>
                <option value="all">Any status</option>
                <option value="todo">Not done</option>
                <option value="reading">Reading</option>
                <option value="done">Done</option>
              </select>
            </label>
          )}
        </div>
      </div>
      <div className="row-between plan-lib-count">
        <p className="subtle" aria-live="polite">
          {list.length} {list.length === 1 ? 'resource' : 'resources'}{f.week !== 'all' && ` in ${weekShort.get(f.week) ?? f.week}`}
          {active && <> · <button type="button" className="link-btn" onClick={clear}>Clear filters</button></>}
        </p>
        <div className="plan-seg hide-sm" role="group" aria-label="Layout">
          <button type="button" aria-pressed={layout === 'list'} onClick={() => pick('list')}><Icon name="list" size={14} />List</button>
          <button type="button" aria-pressed={layout === 'cards'} onClick={() => pick('cards')}><Icon name="grid" size={14} />Cards</button>
        </div>
      </div>

      {!list.length ? (
        <EmptyState icon="search" title="No matches" action={<Button onClick={clear}>Clear filters</Button>}>Try another word, or widen the filters.</EmptyState>
      ) : (
        groups.map((g) => (
          <section key={g.w?.id ?? 'all'} className="plan-lib-group" aria-label={g.w ? (g.w.number ? `Week ${g.w.number}` : g.w.title) : 'Results'}>
            {g.w && (
              <h2 className="plan-lib-gh">
                <Link to={{ name: 'week', week: g.w.id }}><span className="num">{g.w.short}</span>{g.w.title}</Link>
                <span className="subtle num">{personal ? `${g.items.filter((r) => hub.isOn('resource', r.id)).length}/` : ''}{g.items.length}</span>
              </h2>
            )}
            <ul className={`list-plain ${layout === 'cards' ? 'plan-lib-cards' : 'plan-lib-list'}`}>
              {g.items.map((r) => <LibItem key={r.id} r={r} week={weekShort.get(r.week) ?? ''} />)}
            </ul>
          </section>
        ))
      )}
      <p className="subtle plan-small"><Icon name="info" size={14} /> Verified = checked against a first-party page. “Link only” resources have a non-commercial licence: we link to them and never copy their content.</p>
    </div>
  );
}

function LibItem({ r, week }: { r: Resource; week: string }) {
  const hub = useHub();
  const reading = useReading();
  const done = hub.isOn('resource', r.id);
  const isReading = !done && reading.has(r.id);
  return (
    <li className="plan-lib-item" data-done={done || undefined}>
      <div className="plan-lib-check"><Checkbox checked={done} onChange={() => hub.actions.toggle('resource', r.id)} label={`Mark "${r.title}" done`} hideLabel track="learn" /></div>
      <div className="plan-lib-main">
        <div className="plan-lib-tags">
          <PriorityBadge p={r.priority} />
          <span className="num">{week}</span>
          <span>{resourceType(r)}</span>
          {r.verified_on && <span className="plan-verified" title={`Checked ${r.verified_on}`}><Icon name="check-circle" size={12} />Verified</span>}
          {r.license === 'link-only' && <span className="plan-linkonly" title="Non-commercial licence: linked, never copied">Link only</span>}
        </div>
        <ResourceTitle r={r} />
        <p className="plan-res-why">{r.why}</p>
      </div>
      <div className="plan-lib-facts">
        <span><Icon name="clock" size={13} /><span className="num">{r.time}</span></span>
        <span><Icon name="dollar" size={13} />{r.cost}</span>
      </div>
      <div className="plan-lib-act">
        {done ? <Badge tone="success">Done</Badge> : (
          <button type="button" className="plan-reading" aria-pressed={isReading} onClick={() => reading.toggle(r.id)}>
            <Icon name="bookmark" size={14} />{isReading ? 'Reading' : 'Start reading'}<span className="visually-hidden">: {r.title}</span>
          </button>
        )}
      </div>
    </li>
  );
}

function Changes() {
  const { data } = useHub();
  const { search, setSearch } = useRouter();
  const tags = [...new Set(data.ecosystem.map((e) => e.tag))];
  const tag = search.get('tag');
  const byWeek = useMemo(() => ecosystemByWeek(data), [data]);
  const weeksFor = (title: string) => data.weeks.filter((w) => byWeek.get(w.id)?.some((e) => e.title === title));
  const list = data.ecosystem.filter((e) => !tag || e.tag === tag);
  return (
    <div className="stack">
      <p className="muted plan-small">What moved in 2026, what it means for the plan, and what to mention in interviews.</p>
      <div className="row" role="group" aria-label="Filter by kind">
        <button type="button" className="plan-pill" aria-pressed={!tag} onClick={() => setSearch({ tag: null })}>All</button>
        {tags.map((t) => <button key={t} type="button" className="plan-pill" aria-pressed={tag === t} onClick={() => setSearch({ tag: tag === t ? null : t })}>{t}</button>)}
      </div>
      <ol className="list-plain plan-changes">
        {list.map((e) => (
          <li key={e.title} className="plan-change">
            <div className="plan-change-when"><span className="num">{e.date}</span><span className="plan-tag" data-tag={e.tag}>{e.tag}</span></div>
            <div className="plan-change-body">
              {e.url ? <a href={e.url} target="_blank" rel="noopener" className="plan-res-title">{e.title}<Icon name="arrow-up-right" size={14} /></a> : <span className="plan-res-title">{e.title}</span>}
              <p className="plan-res-why">{e.meaning}</p>
              {weeksFor(e.title).length > 0 && (
                <p className="plan-res-meta">Relevant to {weeksFor(e.title).map((w, i) => <span key={w.id}>{i > 0 && ', '}<Link to={{ name: 'week', week: w.id }}>{w.number ? `week ${w.number}` : w.title}</Link></span>)}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="plan-outcome"><span className="plan-outcome-k"><Icon name="sparkles" size={16} />Staying current</span><p>{data.copy.staying_current}</p></div>
    </div>
  );
}

function Costs() {
  const { data } = useHub();
  return (
    <div className="stack">
      <p className="muted plan-small">{data.copy.budget_intro} <Link to={{ name: 'budget' }}>Track your spend</Link>.</p>
      <div className="card card-pad-none plan-costs">
        <div className="plan-cost plan-cost-head" aria-hidden="true"><span>Item</span><span>Cost</span><span>Note</span></div>
        <ul className="list-plain">
          {data.costs.map((c) => (
            <li key={c.item} className="plan-cost">
              <span className="plan-cost-item">{c.item}</span>
              <span className="plan-cost-amt num"><span className="visually-hidden">Cost: </span>{c.cost}</span>
              <span className="plan-cost-note muted">{c.note}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="subtle plan-small">{data.copy.budget_tip}</p>
    </div>
  );
}
