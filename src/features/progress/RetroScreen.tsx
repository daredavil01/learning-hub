// Progress › Weekly review (/progress/review/w3): four short steps, each skippable.
// 1 Look back (numbers, all derived) · 2 Reflect (prompts from roadmap `reviews.weekly`, how the week felt)
// · 3 Rate the week's project (rubric:{projectId}.{criterionId} → { at, level }) · 4 Next week (focus + one thing).
// Saves retro:{weekId} → { at, answers, rating, focus, stats } with revert off: written text never disappears.
// A draft is kept on this device while you go, so a reload does not lose it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useHub, safeGet, safeSet } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Badge, Button, Card, Checkbox, EmptyState, Icon, PageHeader, ProgressBar, TrackChip, buttonClass } from '../../ui/index.ts';
import { isDone, stamp } from '../../lib/store.ts';
import { ProgressNav, fmtDate, useProgress } from './common.tsx';
import { TRACKS, TRACK_NAME, fmtHours, plural, type Retro } from './model.ts';

type Draft = { answers: Record<string, string>; rating?: number; focus?: string };
const STEPS = ['Look back', 'Reflect', 'Rate the project', 'Next week'];
const draftKey = (w: string) => `ai60-retro-draft:${w}`;
const FOCUS: [string, string][] = [['learn', 'Learn'], ['build', 'Build'], ['interview', 'Interview'], ['catchup', 'Catch up']];

export function RetroScreen({ week }: { week: string }) {
  const hub = useHub();
  const { data, plan, items, actions, mode } = hub;
  const { model: m } = useProgress();
  const w = data.weeks.find((x) => x.id === week && x.number);
  const saved = items[`retro:${week}`] as Retro | undefined;
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>({ answers: {} });
  const [done, setDone] = useState(false);
  const loaded = useRef(false);
  const stepHead = useRef<HTMLHeadingElement>(null);

  // Start from the saved review, else this device's draft.
  useEffect(() => {
    if (loaded.current || !hub.ready) return;
    loaded.current = true;
    if (saved) setDraft({ answers: { ...(saved.answers ?? {}) }, rating: saved.rating, focus: saved.focus });
    else {
      try { const d = JSON.parse(safeGet(draftKey(week)) ?? 'null'); if (d?.answers) setDraft(d); } catch { /* ignore */ }
    }
  }, [hub.ready, saved, week]);
  const update = (patch: Partial<Draft>) => setDraft((d) => {
    const next = { ...d, ...patch, answers: { ...d.answers, ...(patch.answers ?? {}) } };
    safeSet(draftKey(week), JSON.stringify(next));
    return next;
  });
  const go = (n: number) => { setStep(n); requestAnimationFrame(() => stepHead.current?.focus()); };

  if (!w) {
    return (
      <div className="stack-lg prog">
        <PageHeader eyebrow="Progress" title="Week not found" />
        <EmptyState icon="calendar" title="There is no weekly review for this week" action={<Link to={{ name: 'progress' }} className={buttonClass('primary')}>Back to Progress</Link>}>
          Reviews exist for the numbered weeks of the plan.
        </EmptyState>
      </div>
    );
  }

  const ph = plan.phases.find((p) => p.id === w.id) ?? w;
  const stats = m.weekStats(w.id)!;
  const span = ph.end - ph.start + 1;
  const target = Object.fromEntries(TRACKS.map((t) => [t, (data.meta.hours[t] * span) / plan.days])) as Record<(typeof TRACKS)[number], number>;
  const prompts = data.reviews?.weekly ?? [];
  const nextPrompt = prompts.find((p) => p.id === 'wr-next');
  const reflect = prompts.filter((p) => p !== nextPrompt);
  const project = w.project ? data.projects.find((p) => p.id === w.project) : undefined;
  const rubric = project ? data.rubrics.find((r) => r.project === project.id) : undefined;
  const levels = data.rubric_levels ?? [];
  const idx = plan.phases.findIndex((p) => p.id === w.id);
  const next = plan.phases.slice(idx + 1).find((p) => !p.race);
  const cps = data.checkpoints.filter((c) => c.day >= ph.start && c.day <= ph.end);
  const nextCps = next ? data.checkpoints.filter((c) => c.day >= next.start && c.day <= next.end) : [];
  const quiz = data.quizzes.some((q) => q.week === w.id);
  const sample = mode === 'public';

  const save = () => {
    const value: Retro = { ...stamp(), answers: Object.fromEntries(Object.entries(draft.answers).filter(([, v]) => v.trim())), ...(draft.rating ? { rating: draft.rating } : {}), ...(draft.focus ? { focus: draft.focus } : {}), stats };
    actions.set('retro', w.id, value, { revert: false });
    // Doing the review ticks today's weekend "review" block, when today is in this week.
    const today = hub.today;
    if (hub.status === 'during' && today >= ph.start && today <= ph.end) {
      const i = data.blocks.weekend.findIndex((b) => /review/i.test(b.title));
      const t = plan.tasksByDay[today].find((x) => x.id === `d${today}-${i}`);
      if (i >= 0 && t && plan.dowOf(today) >= 5 && !isDone(items[`task:${t.id}`])) actions.toggle('task', t.id, true);
    }
    safeSet(draftKey(w.id), null);
    setDone(true);
    actions.toast(`Week ${w.number} review saved`, { tone: 'success' });
  };

  const lookBackSentence = (() => {
    const bits = TRACKS.map((t) => {
      const d = stats.hours[t] - target[t];
      return Math.abs(d) < 1 ? `${TRACK_NAME[t]} on plan` : d > 0 ? `${TRACK_NAME[t]} ${fmtHours(d)} over` : `${TRACK_NAME[t]} ${fmtHours(-d)} under`;
    });
    return `${bits.join(' · ')}.`;
  })();

  return (
    <div className="stack-lg prog">
      <PageHeader eyebrow={`Progress · Weekly review`} title={`Week ${w.number} review`} lede={`${w.title} · days ${ph.start}–${ph.end}, ${plan.fmtD(ph.start)} to ${plan.fmtD(ph.end)}`}
        actions={saved ? <Badge tone="success">Saved {fmtDate(saved.at)}</Badge> : undefined} />
      <ProgressNav />

      {done ? (
        <Card className="prog-retro-done stack">
          <span className="prog-retro-icon" aria-hidden="true"><Icon name="check-circle" size={22} /></span>
          <h2 className="h3">Week {w.number}, reviewed.</h2>
          <p className="muted">{next ? `Next up: ${plan.label(next)}.` : 'That was the last numbered week.'}{draft.focus ? ` Focus: ${FOCUS.find(([k]) => k === draft.focus)?.[1]}.` : ''} It shows in your log between the weeks.</p>
          <div className="row">
            <Link to={{ name: 'progress' }} className={buttonClass('primary')}>Back to Progress</Link>
            <Link to={{ name: 'log' }} className={buttonClass('secondary')}>Open the log</Link>
            <Button variant="ghost" onClick={() => setDone(false)}>Edit again</Button>
          </div>
        </Card>
      ) : (
        <div className="prog-retro">
          <ol className="prog-steps list-plain" aria-label="Steps">
            {STEPS.map((s, i) => (
              <li key={s}>
                <button type="button" className={`prog-step${i === step ? ' is-current' : ''}${i < step ? ' is-past' : ''}`} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>
                  <span className="num">{i + 1}</span>{s}
                </button>
              </li>
            ))}
          </ol>

          <Card as="section" className="prog-retro-panel stack" aria-labelledby="prog-step-h">
            <p className="eyebrow" aria-live="polite">Step {step + 1} of {STEPS.length}</p>
            <h2 id="prog-step-h" ref={stepHead} tabIndex={-1} className="h3">{STEPS[step]}</h2>

            {step === 0 && (
              <div className="stack">
                {sample ? <p className="muted">When you track the plan, this step shows your week in numbers: blocks done, hours by track against the plan, active days and reviews.</p> : <>
                  <p className="prog-lead">{lookBackSentence}</p>
                  <dl className="prog-stats prog-stats-4">
                    <div><dt>Blocks done</dt><dd><span className="num prog-stat-v">{stats.blocks[0]}/{stats.blocks[1]}</span></dd></div>
                    <div><dt>Hours</dt><dd><span className="num prog-stat-v">{fmtHours(stats.hours.learn + stats.hours.build + stats.hours.interview)}</span></dd></div>
                    <div><dt>Active days</dt><dd><span className="num prog-stat-v">{stats.activeDays}/{span}</span></dd></div>
                    <div><dt>Card reviews</dt><dd><span className="num prog-stat-v">{stats.reviews}</span></dd></div>
                  </dl>
                  <div className="prog-retro-tracks">
                    {TRACKS.map((t) => (
                      <div key={t} className="prog-retro-track">
                        <TrackChip track={t} />
                        <ProgressBar track={t} value={target[t] ? stats.hours[t] / target[t] : 0} label={`${TRACK_NAME[t]}: ${fmtHours(stats.hours[t])} of about ${Math.round(target[t])} h`} />
                        <span className="num small">{fmtHours(stats.hours[t])} <span className="subtle">/ {Math.round(target[t])} h</span></span>
                      </div>
                    ))}
                  </div>
                </>}
                {cps.map((c) => (
                  <Checkbox key={c.id} checked={hub.isOn('checkpoint', c.id)} onChange={() => actions.toggle('checkpoint', c.id)} label={`Day ${c.day} checkpoint: ${c.title}`} />
                ))}
                {quiz && <p className="small"><Link to={{ name: 'quiz', week: w.id }}>Take the week {w.number} self-check</Link> <span className="subtle">· five minutes, if you haven't yet</span></p>}
              </div>
            )}

            {step === 1 && (
              <div className="stack">
                <fieldset className="segmented prog-rating">
                  <legend className="label">How did the week feel?</legend>
                  <div className="segmented-row">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <label key={n} className="segmented-opt"><input type="radio" name="retro-rating" checked={draft.rating === n} onChange={() => update({ rating: n })} /><span>{n}{n === 1 ? ' · rough' : n === 5 ? ' · great' : ''}</span></label>
                    ))}
                  </div>
                </fieldset>
                {reflect.slice(0, 3).map((p) => <Prompt key={p.id} id={p.id} prompt={p.prompt} value={draft.answers[p.id] ?? ''} onChange={(v) => update({ answers: { [p.id]: v } })} />)}
                {reflect.length > 3 && (
                  <details className="prog-more-prompts" open={reflect.slice(3).some((p) => draft.answers[p.id])}>
                    <summary>{plural(reflect.length - 3, 'more prompt')} (optional)</summary>
                    <div className="stack">
                      {reflect.slice(3).map((p) => <Prompt key={p.id} id={p.id} prompt={p.prompt} value={draft.answers[p.id] ?? ''} onChange={(v) => update({ answers: { [p.id]: v } })} />)}
                    </div>
                  </details>
                )}
              </div>
            )}

            {step === 2 && (rubric && project ? (
              <div className="stack">
                <p className="muted">{project.title}: where is it now? Pick the line that is true today; it is fine to be early. Ratings save as you pick them.</p>
                {rubric.criteria.map((c) => {
                  const cur = (items[`rubric:${project.id}.${c.id}`] as { level?: string | number } | undefined)?.level;
                  const curIdx = typeof cur === 'number' ? cur : levels.findIndex((l) => l.id === cur);
                  return (
                    <fieldset key={c.id} className="prog-rubric">
                      <legend className="label">{c.label}</legend>
                      {c.levels.map((text, i) => (
                        <label key={i} className={`prog-rubric-opt${curIdx === i ? ' is-on' : ''}`}>
                          <input type="radio" name={`rubric-${c.id}`} checked={curIdx === i} onChange={() => actions.set('rubric', `${project.id}.${c.id}`, stamp({ level: levels[i]?.id ?? String(i) }))} />
                          <span><b>{levels[i]?.label}</b><span className="small muted prog-block">{text}</span></span>
                        </label>
                      ))}
                    </fieldset>
                  );
                })}
              </div>
            ) : <p className="muted">No core project this week, so nothing to rate. Skip ahead.</p>)}

            {step === 3 && (
              <div className="stack">
                {next ? (
                  <Card variant="sunken" pad="sm" className="stack-sm">
                    <span className="eyebrow">Coming up</span>
                    <b>{plan.label(next)}</b>
                    <ul className="list-plain prog-next">
                      {TRACKS.map((t) => <li key={t}><TrackChip track={t} /> <span>{next[t]}</span></li>)}
                    </ul>
                    {nextCps.map((c) => <span key={c.id} className="small"><Icon name="flag" /> Day {c.day} checkpoint: {c.title}</span>)}
                  </Card>
                ) : <p className="muted">That was the last numbered week. The final stretch is about polishing and interviews.</p>}
                <fieldset className="segmented">
                  <legend className="label">One focus for next week</legend>
                  <div className="segmented-row">
                    {FOCUS.map(([k, l]) => <label key={k} className="segmented-opt"><input type="radio" name="retro-focus" checked={draft.focus === k} onChange={() => update({ focus: k })} /><span>{l}</span></label>)}
                  </div>
                </fieldset>
                {nextPrompt && <Prompt id={nextPrompt.id} prompt={nextPrompt.prompt} value={draft.answers[nextPrompt.id] ?? ''} onChange={(v) => update({ answers: { [nextPrompt.id]: v } })} />}
              </div>
            )}

            <div className="prog-retro-nav">
              {step > 0 ? <Button variant="ghost" icon="arrow-left" onClick={() => go(step - 1)}>Back</Button> : <span />}
              {step < STEPS.length - 1
                ? <Button variant="primary" iconEnd="arrow-right" onClick={() => go(step + 1)}>{step === 2 && !rubric ? 'Skip' : 'Next'}</Button>
                : <Button variant="signal" icon="check" onClick={save}>{saved ? 'Save changes' : 'Finish review'}</Button>}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function Prompt({ id, prompt, value, onChange }: { id: string; prompt: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field" htmlFor={`retro-${id}`}>
      <span className="label">{prompt}</span>
      <textarea id={`retro-${id}`} className="textarea" rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
