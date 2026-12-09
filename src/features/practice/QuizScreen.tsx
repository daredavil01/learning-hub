// Weekly self-check (research/05 §3): intro → one item per screen → result. 70 % to pass.
// Attempts are append-only `quiz:{weekId}.{newId}` rows; missed items become `card:x:{weekId}.{itemId}` (Again, due today).
// Keys: 1–4 pick (or self-grade 1 Missed · 2 Partly · 3 Got it) · Enter check / next.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import type { Kind } from '../../lib/store.ts';
import { newId } from '../../lib/store.ts';
import { fromRoadmap, PASS, quizStatus, scoreAttempt, scoreItem, type Answer, type Attempt, type QuizItem, type SelfGrade } from '../../lib/quiz.ts';
import { review } from '../../lib/srs.ts';
import { Button, buttonClass, Checkbox, EmptyState, Icon, Kbd, PageHeader, Ring } from '../../ui/index.ts';
import { isCardState } from './deck.ts';
import { learnerDay, LiveRegion, PracticeNav, useScopedKeys, weekLabel } from './shared.tsx';

type Run = { mode: Attempt['mode']; ids: string[]; idx: number; answers: Record<string, Answer>; checked: boolean; revealed: boolean };
const SELF: { v: SelfGrade; label: string; key: string }[] = [{ v: 0, label: 'Missed', key: '1' }, { v: 0.5, label: 'Partly', key: '2' }, { v: 1, label: 'Got it', key: '3' }];
const LETTERS = 'ABCDEFGHI';

export function useQuizData(week: string) {
  const hub = useHub();
  const items = useMemo(() => hub.data.quizzes.filter((q) => q.week === week).map(fromRoadmap), [hub.data, week]);
  const attempts = useMemo(() => hub.list<Attempt>('quiz').filter(([id, v]) => id.startsWith(`${week}.`) && v && typeof v === 'object').map(([, v]) => v), [hub.items, week]);
  const status = useMemo(() => quizStatus(items, attempts), [items, attempts]);
  return { items, attempts, status };
}

export function QuizScreen({ week }: { week: string }) {
  const hub = useHub();
  const w = hub.data.weeks.find((x) => x.id === week);
  const { items, attempts, status } = useQuizData(week);
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<{ attempt: Attempt; saved: boolean } | null>(null);
  useEffect(() => { setRun(null); setResult(null); }, [week]);

  if (!w || !items.length) {
    return (
      <div className="stack-lg pr-page">
        <PageHeader eyebrow="Practice · Self-check" title="Self-check not found" />
        <EmptyState icon="alert" title={`There is no self-check for “${week}”.`} action={<Link to={{ name: 'practice' }} className="btn btn-primary">All self-checks</Link>}>
          Self-checks exist for each numbered week of the plan.
        </EmptyState>
      </div>
    );
  }
  const byId = new Map(items.map((i) => [i.id, i]));
  const begin = (mode: Attempt['mode'], ids: string[]) => { setResult(null); setRun({ mode, ids, idx: 0, answers: {}, checked: false, revealed: false }); };
  const shuffled = () => [...items.map((i) => i.id)].sort(() => Math.random() - 0.5);

  return (
    <div className="stack-lg pr-page">
      <PageHeader eyebrow={`Practice · Self-check · ${w.short}`} title={`${weekLabel(hub.data, week)}: ${w.title}`}
        lede={run ? undefined : `${items.length} questions, about ${Math.max(3, Math.round(items.length * 0.6))} minutes. ${Math.round(PASS * 100)}% passes. Missed questions join your review deck.`} />
      <PracticeNav />
      {run ? (
        <QuizRun run={run} setRun={setRun} byId={byId}
          onDone={(r) => { setRun(null); setResult(r); }} onQuit={() => setRun(null)} />
      ) : result ? (
        <QuizResult week={week} result={result} setResult={setResult} byId={byId}
          onRetryMissed={(ids) => begin('retry', ids)} onRetake={() => begin('full', shuffled())} />
      ) : (
        <QuizIntro week={week} items={items} attempts={attempts} status={status}
          onStart={() => begin('full', items.map((i) => i.id))} onRetry={() => begin('retry', status.missed)} />
      )}
    </div>
  );
}

function QuizIntro({ week, items, attempts, status, onStart, onRetry }: {
  week: string; items: QuizItem[]; attempts: Attempt[]; status: ReturnType<typeof quizStatus>; onStart: () => void; onRetry: () => void;
}) {
  const hub = useHub();
  const scope = useRef<HTMLDivElement>(null);
  useScopedKeys(scope, (e) => {
    if (e.key === 'Enter' && !['BUTTON', 'A'].includes((e.target as HTMLElement).tagName)) { onStart(); return true; }
    return false;
  });
  const weeks = [...new Set(hub.data.quizzes.map((q) => q.week))];
  const recall = items.filter((i) => i.type === 'recall').length;
  return (
    <div className="stack-lg" ref={scope}>
      <section className="card pr-quiz-intro" aria-labelledby="pr-qi-title">
        <div className="stack">
          <p className="eyebrow" id="pr-qi-title">{attempts.length ? `${attempts.length} attempt${attempts.length === 1 ? '' : 's'} so far` : 'Not tried yet'}</p>
          <p className="pr-qi-line">{items.length - recall} multiple choice · {recall} free recall (you grade yourself)</p>
          <div className="row">
            <Button variant="signal" size="lg" icon="play" onClick={onStart}>{attempts.length ? 'Take it again' : 'Start self-check'}</Button>
            {status.missed.length > 0 && <Button size="lg" icon="rotate" onClick={onRetry}>Retry missed ({status.missed.length})</Button>}
          </div>
          <p className="subtle"><Kbd>Enter</Kbd> start · <Kbd>1</Kbd>–<Kbd>4</Kbd> pick · <Kbd>Enter</Kbd> check and next</p>
        </div>
        <div className="pr-qi-score">
          <Ring value={status.best} size={112} stroke={3} label={attempts.length ? `Best score ${Math.round(status.best * 100)} percent` : 'No score yet'} track={status.passed ? undefined : 'interview'}>
            {attempts.length ? `${Math.round(status.best * 100)}%` : '–'}
          </Ring>
          <span className="subtle">{status.passed ? <><Icon name="check-circle" size={14} /> Passed</> : `Best · pass at ${Math.round(PASS * 100)}%`}</span>
        </div>
      </section>
      <nav aria-label="Other self-checks" className="stack-sm">
        <p className="h4">All self-checks</p>
        <QuizWeekStrip weeks={weeks} current={week} />
      </nav>
      <p className="subtle"><Link to={{ name: 'week', week }}>Back to {weekLabel(hub.data, week)} in the plan</Link></p>
    </div>
  );
}

/** Row of week chips with best score; used here and on the Practice overview. */
export function QuizWeekStrip({ weeks, current }: { weeks: string[]; current?: string }) {
  const hub = useHub();
  return (
    <ul className="pr-qstrip list-plain">
      {weeks.map((wk) => <QuizWeekChip key={wk} week={wk} current={wk === current} thisWeek={hub.plan.phaseOf(hub.today)?.id === wk} />)}
    </ul>
  );
}
function QuizWeekChip({ week, current, thisWeek }: { week: string; current: boolean; thisWeek: boolean }) {
  const hub = useHub();
  const { attempts, status } = useQuizData(week);
  const w = hub.data.weeks.find((x) => x.id === week);
  const state = !attempts.length ? 'untried' : status.passed ? 'passed' : 'tried';
  return (
    <li>
      <Link to={{ name: 'quiz', week }} className={`pr-qchip is-${state}`} aria-current={current ? 'page' : undefined}>
        <span className="pr-qchip-w">{w?.short ?? week}{thisWeek && <span className="pr-now-dot" title="This week" />}</span>
        <span className="num pr-qchip-score">{attempts.length ? `${Math.round(status.best * 100)}%` : '—'}</span>
        <span className="visually-hidden">{state === 'passed' ? 'passed' : state === 'tried' ? 'not passed yet' : 'not tried'}{thisWeek ? ', this week' : ''}</span>
      </Link>
    </li>
  );
}

function QuizRun({ run, setRun, byId, onDone, onQuit }: {
  run: Run; setRun: (r: Run) => void; byId: Map<string, QuizItem>;
  onDone: (r: { attempt: Attempt; saved: boolean }) => void; onQuit: () => void;
}) {
  const item = byId.get(run.ids[run.idx])!;
  const ans = run.answers[item.id] ?? {};
  const root = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const last = run.idx === run.ids.length - 1;
  useEffect(() => { qRef.current?.focus({ preventScroll: true }); }, [run.idx]);
  useEffect(() => { if (run.checked) nextRef.current?.focus({ preventScroll: true }); }, [run.checked]);

  const setAns = (a: Answer) => setRun({ ...run, answers: { ...run.answers, [item.id]: a } });
  const pick = (i: number) => {
    if (run.checked || item.type === 'recall') return;
    if (item.type === 'single') setAns({ pick: [i] });
    else { const s = new Set(ans.pick ?? []); s.has(i) ? s.delete(i) : s.add(i); setAns({ pick: [...s].sort() }); }
  };
  const canCheck = item.type === 'recall' ? ans.self !== undefined : (ans.pick?.length ?? 0) > 0;
  const check = () => { if (canCheck && !run.checked) setRun({ ...run, checked: true }); };
  const selfGrade = (v: SelfGrade) => setRun({ ...run, answers: { ...run.answers, [item.id]: { ...ans, self: v } }, checked: true });
  const next = () => {
    if (!last) { setRun({ ...run, idx: run.idx + 1, checked: false, revealed: false }); return; }
    const items = run.ids.map((id) => byId.get(id)!);
    const s = scoreAttempt(items, run.answers);
    const answers = Object.fromEntries(Object.entries(run.answers).map(([k, a]) => [k, a.text ? { ...a, text: a.text.slice(0, 1000) } : a]));
    onDone({ attempt: { at: new Date().toISOString(), mode: run.mode, items: run.ids, answers, score: Math.round(s.score * 100) / 100, max: s.max }, saved: false });
  };

  useScopedKeys(root, (e) => {
    const n = Number(e.key);
    if (item.type !== 'recall' && n >= 1 && n <= item.options.length && !run.checked) { pick(n - 1); return true; }
    if (item.type === 'recall' && run.revealed && !run.checked && n >= 1 && n <= 3) { selfGrade(SELF[n - 1].v); return true; }
    if (e.key === 'Enter') {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'BUTTON' || tag === 'A') return false; // let the focused control act
      if (run.checked) { next(); return true; }
      if (item.type === 'recall' && !run.revealed) { setRun({ ...run, revealed: true }); return true; }
      if (canCheck) { check(); return true; }
    }
    return false;
  });

  const score = run.checked ? scoreItem(item, ans) : 0;
  const live = run.checked ? (score === 1 ? 'Correct.' : score > 0 ? 'Partly correct.' : 'Not quite.') + (item.type !== 'recall' && item.why ? ` ${item.why}` : '') : `Question ${run.idx + 1} of ${run.ids.length}.`;

  return (
    <div ref={root} className="pr-quiz" role="region" aria-label="Self-check">
      <LiveRegion text={live} />
      <div className="pr-session-top">
        <span className="num pr-count">{run.idx + 1}<span className="subtle"> / {run.ids.length}</span></span>
        <ol className="pr-cells" aria-hidden="true">
          {run.ids.map((id, i) => {
            const it = byId.get(id)!;
            const s = i < run.idx || (i === run.idx && run.checked) ? scoreItem(it, run.answers[id]) : undefined;
            return <li key={id} className={`pr-cell ${s === undefined ? '' : s === 1 ? 'is-good' : s > 0 ? 'is-hard' : 'is-again'} ${i === run.idx ? 'is-now' : ''}`} />;
          })}
        </ol>
        <div className="row pr-session-tools">
          {run.mode === 'retry' && <span className="subtle">Retry · practice only</span>}
          <Button variant="ghost" size="sm" icon="x" onClick={onQuit}>Quit</Button>
        </div>
      </div>

      <article className="pr-qcard card" key={item.id}>
        <p className="eyebrow">{item.type === 'recall' ? 'Free recall · answer in your own words' : item.type === 'multi' ? 'Pick all that apply' : 'Pick one'}</p>
        <h2 className="pr-q" ref={qRef} tabIndex={-1}>{item.q}</h2>

        {item.type !== 'recall' ? (
          <fieldset className="pr-options" disabled={run.checked}>
            <legend className="visually-hidden">Options</legend>
            {item.options.map((o, i) => {
              const picked = ans.pick?.includes(i) ?? false;
              const right = item.type === 'single' ? item.answer === i : item.answer.includes(i);
              const mark = run.checked ? (right ? 'is-right' : picked ? 'is-wrong' : 'is-dim') : picked ? 'is-picked' : '';
              return (
                <label key={i} className={`pr-option ${mark}`}>
                  <input type={item.type === 'single' ? 'radio' : 'checkbox'} name={`opt-${item.id}`} checked={picked} onChange={() => pick(i)} className="visually-hidden" />
                  <span className="pr-option-key" aria-hidden="true">{run.checked ? (right ? <Icon name="check" size={14} /> : picked ? <Icon name="x" size={14} /> : LETTERS[i]) : i + 1}</span>
                  <span className="pr-option-text">{o}</span>
                  {run.checked && right && <span className="visually-hidden"> (correct answer)</span>}
                  {run.checked && picked && !right && <span className="visually-hidden"> (your pick, wrong)</span>}
                </label>
              );
            })}
          </fieldset>
        ) : (
          <div className="stack">
            <label className="stack-sm">
              <span className="subtle">Your answer (optional, kept with the attempt)</span>
              <textarea className="textarea pr-recall" rows={4} maxLength={1000} value={ans.text ?? ''} readOnly={run.revealed}
                onChange={(e) => setAns({ ...ans, text: e.target.value })} placeholder="Say it out loud or type the key points…" />
            </label>
            {!run.revealed ? (
              <div><Button variant="primary" onClick={() => setRun({ ...run, revealed: true })}>Show model answer</Button></div>
            ) : (
              <div className="pr-model">
                <p className="eyebrow">Model answer</p>
                {item.points.map((p) => <p key={p}>{p}</p>)}
                {!run.checked && (
                  <div className="stack-sm">
                    <p className="h4">How close were you?</p>
                    <div className="pr-self" role="group" aria-label="Grade yourself">
                      {SELF.map((s) => (
                        <button key={s.key} type="button" className={`pr-grade pr-grade-${s.v === 0 ? 'again' : s.v === 1 ? 'good' : 'hard'}`} onClick={() => selfGrade(s.v)} aria-keyshortcuts={s.key}>
                          <span className="pr-grade-top"><kbd>{s.key}</kbd><span className="pr-grade-name">{s.label}</span></span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {run.checked && (
          <div className={`pr-feedback ${score === 1 ? 'is-right' : score > 0 ? 'is-partly' : 'is-wrong'}`}>
            <p className="pr-feedback-head"><Icon name={score === 1 ? 'check-circle' : score > 0 ? 'circle' : 'alert'} size={18} />{score === 1 ? 'Correct' : score > 0 ? 'Partly' : item.type === 'recall' ? 'Missed: it joins your review deck' : 'Not quite'}</p>
            {item.type !== 'recall' && item.why && <p>{item.why}</p>}
          </div>
        )}

        <div className="pr-qactions">
          {!run.checked ? (
            item.type !== 'recall' && <Button variant="primary" size="lg" onClick={check} disabled={!canCheck}>Check <Kbd>Enter</Kbd></Button>
          ) : (
            <button ref={nextRef} type="button" className={buttonClass('primary', 'lg')} onClick={next}>{last ? 'See result' : 'Next'}<Icon name="arrow-right" size={16} /></button>
          )}
        </div>
      </article>
    </div>
  );
}

function QuizResult({ week, result, setResult, byId, onRetryMissed, onRetake }: {
  week: string; result: { attempt: Attempt; saved: boolean }; setResult: (r: { attempt: Attempt; saved: boolean }) => void;
  byId: Map<string, QuizItem>; onRetryMissed: (ids: string[]) => void; onRetake: () => void;
}) {
  const hub = useHub();
  const { attempt } = result;
  const items = attempt.items.map((id) => byId.get(id)!).filter(Boolean);
  const s = scoreAttempt(items, attempt.answers);
  const [addCards, setAddCards] = useState(true);
  const cardsWritten = useRef<[string, unknown][]>([]);
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headRef.current?.focus(); }, []);

  const writeCards = () => {
    const today = learnerDay(hub.now), at = new Date().toISOString();
    const prev: [string, unknown][] = [];
    const rows: [Kind, string, unknown][] = s.missed.map((itemId) => {
      const id = `x:${week}.${itemId}`;
      const old = hub.items[`card:${id}`];
      prev.push([id, old]);
      return ['card', id, review(isCardState(old) ? old : undefined, 1, today, at)];
    });
    cardsWritten.current = prev;
    return rows;
  };
  const save = (withCards: boolean) => hub.actions.requireWorkspace(() => {
    const rows: [Kind, string, unknown][] = [['quiz', `${week}.${newId()}`, attempt], ...(withCards ? writeCards() : [])];
    hub.actions.setMany(rows);
    setResult({ attempt, saved: true });
  });
  // Signed-in and demo learners save at once; public visitors choose to (it asks "Track this?").
  useEffect(() => { if (!result.saved && hub.mode !== 'public') save(true); }, []);

  const toggleCards = (on: boolean) => {
    setAddCards(on);
    if (!result.saved) return;
    if (on) hub.actions.setMany(writeCards());
    else for (const [id, old] of cardsWritten.current) old === undefined ? hub.actions.remove('card', id) : hub.actions.set('card', id, old);
  };

  const pct = Math.round(s.pct * 100);
  return (
    <div className="stack-lg">
      <section className={`card pr-result ${s.passed ? 'is-pass' : ''}`} aria-labelledby="pr-result-title">
        <div className="pr-result-score">
          <Ring value={s.pct} size={132} stroke={3} label={`${pct} percent`} track={s.passed ? 'learn' : 'interview'}>{pct}%</Ring>
        </div>
        <div className="stack">
          <p className="eyebrow">{attempt.mode === 'retry' ? 'Retry · practice, best score unchanged' : s.passed ? 'Passed' : `Pass mark ${Math.round(PASS * 100)}%`}</p>
          <h2 id="pr-result-title" ref={headRef} tabIndex={-1} className="pr-result-title">
            <span className="num">{fmtScore(s.score)}<span className="subtle"> / {s.max}</span></span><span>{s.passed ? 'Nicely done.' : 'Close the gaps.'}</span>
          </h2>
          <p className="muted">{s.missed.length ? `${s.missed.length} to revisit.` : 'Every question right.'} {result.saved ? 'Saved to your progress.' : ''}</p>
          {s.missed.length > 0 && (
            <Checkbox checked={addCards} onChange={toggleCards} label="Add misses to review" description="They come back in your review queue, due today." />
          )}
          <div className="row">
            {!result.saved && <Button variant="signal" icon="check" onClick={() => save(addCards)}>Save my score</Button>}
            {s.missed.length > 0 && <Button variant={result.saved ? 'primary' : 'secondary'} icon="rotate" onClick={() => onRetryMissed(s.missed)}>Retry missed ({s.missed.length})</Button>}
            <Button icon="rotate" onClick={onRetake}>Retake all (shuffled)</Button>
            <Link to={{ name: 'week', week }} className="btn btn-ghost">Back to {weekLabel(hub.data, week)}</Link>
          </div>
        </div>
      </section>
      {s.missed.length > 0 && (
        <section className="stack" aria-labelledby="pr-missed-title">
          <h2 className="h3" id="pr-missed-title">To revisit</h2>
          <ol className="list-plain pr-missed">
            {s.missed.map((id) => {
              const it = byId.get(id)!;
              const a = attempt.answers[id];
              return (
                <li key={id} className="card card-pad-sm pr-missed-item">
                  <p className="pr-missed-q">{it.q}</p>
                  {it.type === 'recall' ? (
                    <p className="muted"><strong>Model answer:</strong> {it.points.join(' ')}</p>
                  ) : (
                    <>
                      <p><Icon name="check" size={14} /> <strong>{it.type === 'single' ? it.options[it.answer] : it.answer.map((i) => it.options[i]).join(' · ')}</strong></p>
                      {a?.pick?.length ? <p className="subtle">You picked: {a.pick.map((i) => it.options[i]).join(' · ')}</p> : null}
                      {it.why && <p className="muted">{it.why}</p>}
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
const fmtScore = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
