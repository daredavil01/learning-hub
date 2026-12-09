// Small, live-looking previews of the practice features: a review card that flips, a quiz question you
// can answer, a slice of the concept map, and a streak with milestones. All local state; nothing saved.
import { useMemo, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import type { Route } from '../../lib/router.ts';
import { Icon, type IconName } from '../../ui/index.ts';

type Feature = { title: string; body: string };

function Tile({ icon, f, meta, to, cta, children }: { icon: IconName; f: Feature; meta: string; to: Route; cta: string; children: React.ReactNode }) {
  return (
    <article className="lg-tile card">
      <div className="lg-tile-demo">{children}</div>
      <div className="lg-tile-text">
        <h3 className="h4"><Icon name={icon} size={18} />{f.title}</h3>
        <p className="muted">{f.body}</p>
        <p className="lg-tile-meta num">{meta}</p>
        <Link to={to} className="lg-tile-link">{cta}<Icon name="arrow-right" size={14} /></Link>
      </div>
    </article>
  );
}

const GRADES = [['Again', '1m'], ['Hard', '8m'], ['Good', '1d'], ['Easy', '4d']] as const;

function ReviewDemo() {
  const { data } = useHub();
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const q = data.questions[i % data.questions.length];
  return (
    <div className="lg-review">
      <div className={`lg-flip${shown ? ' is-flipped' : ''}`}>
        <div className="lg-flip-face lg-flip-front" aria-hidden={shown}>
          <p className="eyebrow">Question · {i + 1} of {data.questions.length}</p>
          <p className="lg-review-q">{q.q}</p>
        </div>
        <div className="lg-flip-face lg-flip-back" aria-hidden={!shown}>
          <p className="eyebrow">Key points</p>
          <ul className="lg-review-points">
            {q.points.slice(0, 3).map((pt) => <li key={pt}>{pt}</li>)}
          </ul>
        </div>
      </div>
      {shown ? (
        <div className="lg-grades" role="group" aria-label="How well did you recall it?">
          {GRADES.map(([g, iv], n) => (
            <button key={g} type="button" className="lg-grade" data-grade={n} onClick={() => { setShown(false); setI(i + 1); }}>
              <span>{g}</span><span className="num">{iv}</span>
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="btn btn-secondary btn-sm lg-reveal" onClick={() => setShown(true)}>
          Show answer <kbd className="btn-kbd">Space</kbd>
        </button>
      )}
    </div>
  );
}

function QuizDemo() {
  const { data } = useHub();
  const q = data.quizzes.find((x) => x.kind === 'choice');
  const [picked, setPicked] = useState<number | null>(null);
  if (!q || q.kind !== 'choice') return null;
  const right = picked === q.answer;
  return (
    <div className="lg-quiz">
      <p className="lg-quiz-q">{q.q}</p>
      <div className="lg-quiz-opts" role="group" aria-label="Answers">
        {q.options.map((o, n) => {
          const state = picked === null ? undefined : n === q.answer ? 'right' : n === picked ? 'wrong' : 'dim';
          return (
            <button key={o} type="button" className="lg-quiz-opt" data-state={state} disabled={picked !== null} onClick={() => setPicked(n)}>
              <span className="lg-quiz-key num" aria-hidden="true">{'ABCD'[n]}</span>
              <span>{o}</span>
              {state === 'right' && <Icon name="check" size={16} label="Correct answer" />}
              {state === 'wrong' && <Icon name="x" size={16} label="Your answer" />}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {picked !== null && (
          <p className={`lg-quiz-explain ${right ? 'is-right' : 'is-wrong'}`}>
            <strong>{right ? 'Right.' : 'Not quite.'}</strong> {q.explain}{' '}
            <button type="button" className="link-btn" onClick={() => setPicked(null)}>Try again</button>
          </p>
        )}
      </div>
    </div>
  );
}

/** A hub concept and its direct neighbours, laid out around it. */
function MapDemo() {
  const { data } = useHub();
  const { nodes, edges } = data.concepts ?? { nodes: [], edges: [] };
  const [active, setActive] = useState<string | null>(null);
  const slice = useMemo(() => {
    const degree = new Map<string, number>();
    for (const e of edges) for (const id of [e.from, e.to]) degree.set(id, (degree.get(id) ?? 0) + 1);
    const hub: string = [...degree.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? nodes[0]?.id ?? '';
    const near = edges.filter((e) => e.from === hub || e.to === hub).map((e) => (e.from === hub ? e.to : e.from));
    const ids = [hub, ...Array.from(new Set(near)).slice(0, 6)];
    const W = 320, H = 200, cx = W / 2, cy = H / 2;
    const pos = new Map<string, { x: number; y: number }>();
    pos.set(hub, { x: cx, y: cy });
    ids.slice(1).forEach((id, i, arr) => {
      const a = -Math.PI / 2 + (i / arr.length) * Math.PI * 2;
      pos.set(id, { x: cx + Math.cos(a) * 104, y: cy + Math.sin(a) * 74 });
    });
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const es = edges.filter((e) => pos.has(e.from) && pos.has(e.to));
    return { W, H, hub, ids: ids.filter((id) => byId.has(id)), pos, byId, es };
  }, [nodes, edges]);
  const lit = active ?? slice.hub;
  const linked = new Set(slice.es.filter((e) => e.from === lit || e.to === lit).flatMap((e) => [e.from, e.to]));
  return (
    <svg className="lg-map" viewBox={`0 0 ${slice.W} ${slice.H}`} role="img" aria-label={`A slice of the concept map around ${slice.byId.get(slice.hub)?.label}`}>
      {slice.es.map((e) => {
        const a = slice.pos.get(e.from)!, b = slice.pos.get(e.to)!;
        return <line key={`${e.from}-${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={linked.has(e.from) && linked.has(e.to) && (e.from === lit || e.to === lit) ? 'is-on' : undefined} />;
      })}
      {slice.ids.map((id) => {
        const n = slice.byId.get(id)!;
        const { x, y } = slice.pos.get(id)!;
        const label = n.label.length > 20 ? `${n.label.slice(0, 19)}…` : n.label;
        const w = Math.max(64, label.length * 5.6 + 18);
        return (
          <g key={id} data-track={n.track} className={`lg-map-node${id === lit ? ' is-lit' : linked.has(id) ? ' is-near' : ''}`}
            transform={`translate(${x - w / 2} ${y - 11})`} onMouseEnter={() => setActive(id)} onMouseLeave={() => setActive(null)}>
            <rect width={w} height={22} rx={6} />
            <text x={w / 2} y={14.5} textAnchor="middle">{label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function StreakDemo() {
  const { data } = useHub();
  // 21 sample days: a 12-day run, one frozen day inside it, and today lit.
  const cells = Array.from({ length: 21 }, (_, i) => (i === 20 ? 'today' : i < 8 ? (i === 3 ? 'missed' : 'done') : i === 13 ? 'frozen' : 'done'));
  const ms = data.milestones.slice(0, 4);
  return (
    <div className="lg-streak">
      <div className="lg-streak-top">
        <span className="lg-streak-n"><Icon name="flame" size={20} /><span className="num">12</span></span>
        <span className="muted">day streak · <span className="num">1</span> freeze used</span>
      </div>
      <div className="lg-streak-row" role="img" aria-label="Last 21 days: a 12-day streak with one frozen rest day">
        {cells.map((c, i) => (
          <span key={i} className="day" data-level={c === 'done' ? 2 + (i % 3) : undefined} data-state={c === 'today' ? 'today' : c === 'missed' ? 'missed' : c === 'frozen' ? 'rest' : undefined} />
        ))}
      </div>
      <ul className="lg-ms list-plain">
        {ms.map((m, i) => (
          <li key={m.id} className={i < 3 ? 'is-won' : undefined} title={m.condition}>
            <Icon name={i < 3 ? 'trophy' : 'lock'} size={14} />{m.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Previews({ features }: { features: { review: Feature; quiz: Feature; map: Feature; streak: Feature } }) {
  const { data } = useHub();
  const concepts = data.concepts ?? { nodes: [], edges: [] };
  const quizWeeks = new Set(data.quizzes.map((q) => q.week)).size;
  const firstQuizWeek = data.quizzes[0]?.week ?? 'w1';
  return (
    <div className="lg-tiles">
      <Tile icon="layers" f={features.review} meta={`${data.questions.length} questions · ${concepts.nodes.length} concepts · your stories`} to={{ name: 'review' }} cta="Open review"><ReviewDemo /></Tile>
      <Tile icon="check-circle" f={features.quiz} meta={`${data.quizzes.length} questions over ${quizWeeks} weeks`} to={{ name: 'quiz', week: firstQuizWeek }} cta="Try a quiz"><QuizDemo /></Tile>
      {concepts.nodes.length > 0 && <Tile icon="network" f={features.map} meta={`${concepts.nodes.length} concepts · ${concepts.edges.length} links · ${data.glossary.length} terms`} to={{ name: 'concepts' }} cta="Explore the map"><MapDemo /></Tile>}
      <Tile icon="flame" f={features.streak} meta={`${data.milestones.length} milestones`} to={{ name: 'progress' }} cta="See progress"><StreakDemo /></Tile>
    </div>
  );
}
