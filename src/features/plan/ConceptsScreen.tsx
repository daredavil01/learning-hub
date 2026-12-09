// Plan › Concepts: the concept map (one column per week, prerequisite edges; hover or focus lights up
// everything a concept needs and leads to; click opens its panel) and the glossary list, which is also
// the map's small-screen fallback. URL: ?c={nodeId} selects a node, ?term={glossaryId} a term, ?view=list
// shows only the glossary, ?q= filters both.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useHub, type Hub } from '../../app/hub.tsx';
import { Link, useRouter } from '../../app/router.tsx';
import { layout, neighbour, related, type CNode } from '../../lib/conceptmap.ts';
import { fuzzy } from '../../lib/fuzzy.ts';
import { toIso } from '../../lib/plan.ts';
import type { GlossaryTerm, Roadmap } from '../../lib/roadmap.ts';
import { mastery, type CardState } from '../../lib/srs.ts';
import { Button, Checkbox, Icon, Sheet, TRACK_LABEL } from '../../ui/index.ts';
import { currentDay, isPersonal, resourcesOf } from './model.ts';
import { PlanNav } from './parts.tsx';

const COL_W = 212, ROW_H = 68, NODE_W = 176, NODE_H = ROW_H - 16, PAD = 20, HEAD = 44;
type CNodeData = NonNullable<Roadmap['concepts']>['nodes'][number];
type MState = 'locked' | 'new' | 'learning' | 'overdue' | 'mastered';
const MSTATE_LABEL: Record<MState, string> = { locked: 'not started', new: 'new', learning: 'learning', overdue: 'due for review', mastered: 'mastered' };

function wrap(label: string, max = 22): string[] {
  const words = label.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  if (lines.length > 2) return [lines[0], `${lines.slice(1).join(' ').slice(0, max - 1)}…`];
  return lines;
}

function useMastery(hub: Hub) {
  const todayIso = toIso(hub.now);
  const weekIdx = new Map(hub.data.weeks.map((w, i) => [w.id, i]));
  const cur = currentDay(hub);
  const curIdx = cur ? weekIdx.get(hub.plan.phaseOf(cur).id) ?? -1 : hub.status === 'after' ? Infinity : -1;
  return (n: CNodeData): MState | null => {
    if (!isPersonal(hub)) return null;
    const st = (hub.get('card', `c:${n.id}`) ?? (n.glossary ? hub.get('card', `c:${n.glossary}`) : undefined)) as CardState | undefined;
    if (st) return mastery(st, todayIso);
    return (weekIdx.get(n.week) ?? 0) > curIdx ? 'locked' : 'new';
  };
}

export function ConceptsScreen() {
  const hub = useHub();
  const { data } = hub;
  const { search, setSearch } = useRouter();
  const q = search.get('q') ?? '';
  const listOnly = search.get('view') === 'list';
  const concepts = data.concepts;

  return (
    <div className="stack-lg plan">
      <PlanNav />
      <header className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">Plan · {concepts?.nodes.length ?? 0} concepts · {data.glossary.length} terms</p>
          <h1>Concepts</h1>
          <p className="lede">How the ideas build on each other, week by week, and a glossary of every term the plan uses.</p>
        </div>
        <div className="page-head-actions">
          <div className="plan-seg plan-not-sm" role="group" aria-label="View">
            <button type="button" aria-pressed={!listOnly} onClick={() => setSearch({ view: null })} className="plan-seg-map"><Icon name="network" size={14} />Map</button>
            <button type="button" aria-pressed={listOnly} onClick={() => setSearch({ view: 'list' })}><Icon name="list" size={14} />Glossary</button>
          </div>
        </div>
      </header>
      <label className="plan-search plan-concept-search">
        <Icon name="search" size={16} />
        <span className="visually-hidden">Filter concepts and terms</span>
        <input type="search" className="input" value={q} placeholder="Filter concepts and terms" onChange={(e) => setSearch({ q: e.target.value || null })} />
      </label>
      {concepts && !listOnly && <ConceptMap />}
      {concepts && <p className="plan-only-sm subtle plan-small"><Icon name="network" size={14} />The concept map needs a wider screen. Tap “Concept” on a term for what it needs and leads to.</p>}
      <Glossary />
    </div>
  );
}

function ConceptMap() {
  const hub = useHub();
  const { data } = hub;
  const { search, setSearch } = useRouter();
  const nodes = data.concepts!.nodes;
  const edges = data.concepts!.edges;
  const q = (search.get('q') ?? '').trim();
  const sel = search.get('c');
  const [hover, setHover] = useState<string | null>(null);
  const weekIdx = useMemo(() => new Map(data.weeks.map((w, i) => [w.id, i])), [data]);
  const cnodes: CNode[] = useMemo(() => nodes.map((n) => ({ id: n.id, col: weekIdx.get(n.week) ?? 0, requires: edges.filter((e) => e.to === n.id).map((e) => e.from) })), [nodes, edges, weekIdx]);
  const L = useMemo(() => layout(cnodes, { colW: COL_W, rowH: ROW_H, pad: PAD, nodeW: NODE_W }), [cnodes]);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const at = useMemo(() => new Map(L.nodes.map((p) => [p.id, p])), [L]);
  const cols = useMemo(() => [...new Set(cnodes.map((n) => n.col))].sort((a, b) => a - b), [cnodes]);
  const focusId = hover ?? sel;
  const lit = useMemo(() => (focusId && byId.has(focusId) ? related(cnodes, focusId) : null), [focusId, cnodes, byId]);
  const match = (n: CNodeData) => !q || !!fuzzy(q, n.label) || !!fuzzy(q, data.glossary.find((g) => g.id === n.glossary)?.definition ?? '');
  const mstate = useMastery(hub);
  const cur = currentDay(hub);
  const curCol = cur ? weekIdx.get(hub.plan.phaseOf(cur).id) : undefined;
  const svg = useRef<SVGSVGElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const focusNode = (id: string) => svg.current?.querySelector<SVGGElement>(`[data-node="${id}"]`)?.focus();
  const onKey = (e: KeyboardEvent, id: string) => {
    const dir = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' } as const)[e.key as 'ArrowLeft'];
    if (dir) { e.preventDefault(); const n = neighbour(L.nodes, id, dir); if (n) focusNode(n); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSearch({ c: id }); }
    if (e.key === 'Escape' && sel) { e.preventDefault(); setSearch({ c: null }); }
  };
  const jumpToNow = () => {
    if (curCol === undefined || !scroller.current) return;
    scroller.current.scrollTo({ left: Math.max(0, cols.indexOf(curCol) * COL_W - 40), behavior: 'smooth' });
  };
  useEffect(() => { jumpToNow(); }, [curCol]);
  useEffect(() => {
    if (!sel || !scroller.current || !at.get(sel)) return;
    const p = at.get(sel)!;
    const el = scroller.current;
    if (p.x < el.scrollLeft || p.x + NODE_W > el.scrollLeft + el.clientWidth) el.scrollTo({ left: Math.max(0, p.x - 60), behavior: 'smooth' });
  }, [sel]);

  const W = L.width, H = L.height + HEAD;
  const selNode = sel ? byId.get(sel) : undefined;

  return (
    <section className="plan-map-section" aria-labelledby="map-h">
      <div className="row-between">
        <h2 id="map-h" className="h4">Concept map</h2>
        <div className="row plan-map-legend">
          {(['learn', 'build', 'interview'] as const).map((t) => <span key={t} data-track={t} aria-hidden="true"><span className="plan-dot" />{TRACK_LABEL[t]}</span>)}
          <span aria-hidden="true"><svg width="26" height="8"><path d="M1 4h20" stroke="currentColor" strokeWidth="1.5" /><path d="M20 1l4 3-4 3" fill="currentColor" /></svg>leads to</span>
          {cur && <Button size="sm" variant="ghost" icon="target" onClick={jumpToNow}>This week</Button>}
        </div>
      </div>
      <p className="subtle plan-small plan-map-hint">Hover or focus a concept to light up what it needs and what it leads to. Click for its definition. Arrow keys move between concepts.</p>
      <div className={`plan-map-wrap ${selNode ? 'has-panel' : ''}`}>
        <div className="plan-map-scroll card card-pad-none" ref={scroller}>
          <svg ref={svg} className="plan-map" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Concept map: concepts by week, arrows point from a concept to the ones that build on it"
            data-lit={lit ? '' : undefined} onMouseLeave={() => setHover(null)}>
            <defs>
              <marker id="cm-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" className="plan-map-arrow" /></marker>
              <marker id="cm-arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" className="plan-map-arrow-on" /></marker>
            </defs>
            {cols.map((c, i) => {
              const w = data.weeks[c];
              const x = PAD + i * COL_W - (COL_W - NODE_W) / 2;
              return (
                <g key={c} className={`plan-map-col ${c === curCol ? 'is-current' : ''}`}>
                  <rect x={x} y={0} width={COL_W} height={H} className="plan-map-colbg" />
                  <text x={PAD + i * COL_W} y={26} className="plan-map-colh">{w ? clip(w.number ? `W${w.number} · ${w.title}` : w.title, 24) : ''}</text>
                </g>
              );
            })}
            <g transform={`translate(0 ${HEAD})`}>
              {L.edges.map((e) => {
                const on = !!lit && lit.has(e.from) && lit.has(e.to);
                const rel = edges.find((x) => x.from === e.from && x.to === e.to)?.relation;
                return (
                  <path key={`${e.from}>${e.to}`} d={e.d} className={`plan-map-edge ${on ? 'is-on' : ''}`} markerEnd={`url(#${on ? 'cm-arrow-on' : 'cm-arrow'})`}>
                    <title>{`${byId.get(e.from)?.label} → ${rel} → ${byId.get(e.to)?.label}`}</title>
                  </path>
                );
              })}
              {L.nodes.map((p) => {
                const n = byId.get(p.id)!;
                const lines = wrap(n.label);
                const ms = mstate(n);
                const dim = (lit && !lit.has(p.id)) || !match(n);
                const needs = edges.filter((e) => e.to === n.id).map((e) => byId.get(e.from)?.label).filter(Boolean);
                const wk = data.weeks.find((w) => w.id === n.week);
                return (
                  <g key={p.id} data-node={p.id} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0}
                    className={`plan-map-node ${dim ? 'is-dim' : ''} ${sel === p.id ? 'is-sel' : ''}`} data-track={n.track} data-m={ms ?? undefined}
                    aria-pressed={sel === p.id}
                    aria-label={`${n.label}, ${wk?.number ? `week ${wk.number}` : wk?.title}, ${TRACK_LABEL[n.track]}${ms ? `, ${MSTATE_LABEL[ms]}` : ''}${needs.length ? `; needs ${needs.join(', ')}` : ''}`}
                    onMouseEnter={() => setHover(p.id)} onFocus={() => setHover(p.id)} onBlur={() => setHover(null)}
                    onClick={() => setSearch({ c: sel === p.id ? null : p.id })} onKeyDown={(e) => onKeyDown(e, p.id)}>
                    <rect width={NODE_W} height={NODE_H} rx={10} className="plan-map-box" />
                    <rect width={4} height={NODE_H - 16} x={0} y={8} rx={2} className="plan-map-bar" />
                    {lines.map((l, i) => (
                      <text key={i} x={14} y={NODE_H / 2 + (i - (lines.length - 1) / 2) * 16 + 5} className="plan-map-label">{i < lines.length - 1 ? `${l} ` : l}</text>
                    ))}
                    {ms && ms !== 'locked' && ms !== 'new' && <circle cx={NODE_W - 10} cy={10} r={4} className="plan-map-m" />}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
        {selNode && <aside className="plan-map-panel card" aria-label={`About ${selNode.label}`}><ConceptDetail node={selNode} onClose={() => setSearch({ c: null })} /></aside>}
      </div>
    </section>
  );

  function onKeyDown(e: KeyboardEvent, id: string) { onKey(e, id); }
}

/** Resources for a concept: the week's resources whose text mentions the term, else the week's Must list. */
function conceptResources(data: Roadmap, week: string, term?: GlossaryTerm, label?: string) {
  const res = resourcesOf(data, week);
  const words = [term?.term, label].filter(Boolean).join(' ').toLowerCase().split(/[^a-z0-9-]+/).filter((w) => w.length > 4);
  const hit = res.filter((r) => words.some((w) => `${r.title} ${r.why}`.toLowerCase().includes(w)));
  return (hit.length ? hit : res.filter((r) => r.priority === 'must')).slice(0, 4);
}

function ConceptDetail({ node, onClose, onGo }: { node: CNodeData; onClose: () => void; onGo?: (id: string) => void }) {
  const hub = useHub();
  const { data, actions } = hub;
  const { setSearch } = useRouter();
  const edges = data.concepts?.edges ?? [];
  const byId = new Map((data.concepts?.nodes ?? []).map((n) => [n.id, n]));
  const term = data.glossary.find((g) => g.id === node.glossary);
  const wk = data.weeks.find((w) => w.id === node.week);
  const needs = edges.filter((e) => e.to === node.id);
  const leads = edges.filter((e) => e.from === node.id);
  const res = conceptResources(data, node.week, term, node.label);
  const ms = useMastery(hub)(node);
  const go = (id: string) => (onGo ? onGo(id) : setSearch({ c: id }));
  return (
    <div className="plan-detail">
      <div className="plan-detail-head">
        <p className="eyebrow"><span data-track={node.track} className="plan-detail-track"><span className="plan-dot" />{TRACK_LABEL[node.track]}</span> · {wk?.number ? `Week ${wk.number}` : wk?.title}</p>
        <Button variant="ghost" size="sm" icon="x" label="Close" onClick={onClose} />
      </div>
      <h3 className="h3">{node.label}</h3>
      {term && <p className="plan-detail-def">{term.definition}</p>}
      {ms && <p className="plan-detail-m" data-m={ms}><span className="plan-mdot" />{cap(MSTATE_LABEL[ms])}</p>}
      {needs.length > 0 && (
        <div className="plan-detail-block"><span className="eyebrow">Needs</span>
          <ul className="list-plain plan-rel">{needs.map((e) => <li key={e.from}><button type="button" className="plan-term" onClick={() => go(e.from)}>{byId.get(e.from)?.label}</button><span className="subtle">{e.relation}</span></li>)}</ul>
        </div>
      )}
      {leads.length > 0 && (
        <div className="plan-detail-block"><span className="eyebrow">Leads to</span>
          <ul className="list-plain plan-rel">{leads.map((e) => <li key={e.to}><span className="subtle">{e.relation}</span><button type="button" className="plan-term" onClick={() => go(e.to)}>{byId.get(e.to)?.label}</button></li>)}</ul>
        </div>
      )}
      {term && term.related.length > 0 && (
        <div className="plan-detail-block"><span className="eyebrow">Related terms</span>
          <p className="plan-terms">{term.related.map((r) => { const g = data.glossary.find((x) => x.id === r); return g && <Link key={r} to={`/plan/concepts?view=list&term=${r}`} className="plan-term">{g.term}</Link>; })}</p>
        </div>
      )}
      {res.length > 0 && (
        <div className="plan-detail-block"><span className="eyebrow">Study</span>
          <ul className="list-plain plan-detail-res">
            {res.map((r) => (
              <li key={r.id}>
                <Checkbox checked={hub.isOn('resource', r.id)} onChange={() => actions.toggle('resource', r.id)} label={`Mark "${r.title}" done`} hideLabel track="learn" />
                {r.url ? <a href={r.url} target="_blank" rel="noopener">{r.title}</a> : <span>{r.title}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="row">
        {wk && <Link to={{ name: 'week', week: wk.id }} className="btn btn-secondary btn-sm">Open {wk.number ? `week ${wk.number}` : wk.title}</Link>}
        <Link to={{ name: 'review' }} className="btn btn-ghost btn-sm"><Icon name="practice" size={16} />Review cards</Link>
      </div>
    </div>
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Glossary() {
  const hub = useHub();
  const { data } = hub;
  const { search, setSearch } = useRouter();
  const q = (search.get('q') ?? '').trim();
  const termSel = search.get('term');
  const [az, setAz] = useState(false);
  const [sheet, setSheet] = useState<CNodeData | null>(null);
  const nodeFor = new Map((data.concepts?.nodes ?? []).filter((n) => n.glossary).map((n) => [n.glossary!, n]));
  const list = data.glossary.filter((g) => !q || fuzzy(q, g.term) || g.definition.toLowerCase().includes(q.toLowerCase()));
  const byTerm = new Map(data.glossary.map((g) => [g.id, g]));
  const groups = az
    ? [...new Set(list.map((g) => g.term[0].toUpperCase()))].sort().map((k) => ({ key: k, label: k, items: list.filter((g) => g.term[0].toUpperCase() === k).sort((a, b) => a.term.localeCompare(b.term)) }))
    : data.weeks.map((w) => ({ key: w.id, label: w.number ? `Week ${w.number} · ${w.title}` : w.title, items: list.filter((g) => g.week === w.id) })).filter((g) => g.items.length);

  useEffect(() => {
    if (!termSel) return;
    const el = document.getElementById(`term-${termSel}`);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'center' }));
  }, [termSel]);

  return (
    <section className="plan-gloss" aria-labelledby="gloss-h">
      <div className="row-between">
        <h2 id="gloss-h" className="h4">Glossary <span className="subtle num">{list.length}</span></h2>
        <div className="plan-seg" role="group" aria-label="Order">
          <button type="button" aria-pressed={!az} onClick={() => setAz(false)}>By week</button>
          <button type="button" aria-pressed={az} onClick={() => setAz(true)}>A–Z</button>
        </div>
      </div>
      {!list.length && <p className="muted">No terms match “{q}”. <button type="button" className="link-btn" onClick={() => setSearch({ q: null })}>Clear the filter</button></p>}
      <div className="plan-gloss-groups">
        {groups.map((g) => (
          <div key={g.key} className="plan-gloss-group">
            <h3 className="eyebrow plan-gloss-gh">{g.label}</h3>
            <dl className="plan-gloss-list">
              {g.items.map((t) => {
                const node = nodeFor.get(t.id);
                return (
                  <div key={t.id} id={`term-${t.id}`} className={`plan-gloss-item ${termSel === t.id ? 'is-sel' : ''}`}>
                    <dt>
                      {t.term}
                      {node && (
                        <>
                          <button type="button" className="plan-gloss-map plan-only-sm" onClick={() => setSheet(node)}>Concept<Icon name="chevron-right" size={12} /></button>
                          <button type="button" className="plan-gloss-map plan-not-sm" onClick={() => { setSearch({ c: node.id, view: null }); requestAnimationFrame(() => document.getElementById('map-h')?.scrollIntoView({ behavior: 'smooth' })); }}>On the map<Icon name="network" size={12} /></button>
                        </>
                      )}
                    </dt>
                    <dd>
                      <p>{t.definition}</p>
                      {t.related.length > 0 && (
                        <p className="plan-gloss-rel">
                          <span className="subtle">See also</span>
                          {t.related.map((r, i) => byTerm.get(r) && <span key={r}>{i > 0 && ', '}<a href={`/plan/concepts?view=list&term=${r}`} onClick={(e) => { e.preventDefault(); setSearch({ term: r }); }}>{byTerm.get(r)!.term}</a></span>)}
                        </p>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet?.label ?? 'Concept'} hideTitle side="bottom">
        {sheet && <ConceptDetail node={sheet} onClose={() => setSheet(null)} onGo={(id) => setSheet((data.concepts?.nodes ?? []).find((n) => n.id === id) ?? null)} />}
      </Sheet>
    </section>
  );
}
