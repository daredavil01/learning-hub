// Landing `/` (signed out; workspace users see it only with ?public). Pre-rendered in public mode, so
// everything here renders from roadmap.yaml without JS; the hero grid, the sample day and the practice
// previews become interactive once the island hydrates. Nothing on this page writes progress.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Button, Icon, TRACK_LABEL, buttonClass } from '../../ui/index.ts';
import type { Track } from '../../lib/plan.ts';
import { CreatorCard } from '../about/Creator.tsx';
import { fill } from '../../lib/text.ts';
import { HeroGrid } from './HeroGrid.tsx';
import { DayPreview } from './DayPreview.tsx';
import { Previews } from './Previews.tsx';

const TRACKS: Track[] = ['learn', 'build', 'interview'];

export function LandingScreen() {
  const { data, plan, mode, actions } = useHub();
  const L = data.copy.landing;
  const { meta } = data;
  const hours = meta.hours.learn + meta.hours.build + meta.hours.interview;
  const numbered = data.weeks.filter((w) => w.number);
  const vars = { days: meta.days, hours, budget: meta.budget_cap_usd, weeks: numbered.length, projects: data.projects.length };
  const sampleToday = Math.min(plan.days, Math.max(2, Math.round(plan.days * 0.4)));
  const [headA, headB] = splitAround(fill(L.hero_title, vars), String(meta.days));
  const workspace = mode !== 'public';
  const tryIt = () => (workspace ? actions.navigate({ name: 'today' }) : actions.startDemo({ onboarding: true }));
  const tryLabel = workspace ? 'Open Today' : 'Try it free — no account';
  const heroCta = useRef<HTMLDivElement>(null);
  const endCta = useRef<HTMLDivElement>(null);
  const sticky = useStickyCta([heroCta, endCta]);

  return (
    <div className="lg">
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="lg-hero" aria-labelledby="lg-title">
        <div className="lg-hero-bg bg-grid" aria-hidden="true" />
        <div className="lg-hero-text">
          <p className="eyebrow lg-kicker"><span className="lg-kicker-dot" aria-hidden="true" />{meta.title}</p>
          <h1 id="lg-title" className="lg-title">
            {headA}{headB !== null && <><span className="lg-title-num">{meta.days}</span>{headB}</>}
          </h1>
          <p className="lg-sub">{data.about.intro}</p>
          <div className="lg-ctas" ref={heroCta}>
            <Button variant="signal" size="lg" iconEnd="arrow-right" onClick={tryIt}>{tryLabel}</Button>
            <Link className={buttonClass('secondary', 'lg')} to={{ name: 'plan' }}>See the plan</Link>
          </div>
          {!workspace && <p className="hint">{L.hero_hint}</p>}
          <dl className="lg-facts">
            <div><dt>days</dt><dd className="num">{meta.days}</dd></div>
            <div><dt>hours</dt><dd className="num">~{hours}</dd></div>
            <div><dt>projects shipped</dt><dd className="num">{data.projects.length}</dd></div>
            <div><dt>a month, at most</dt><dd className="num">${meta.budget_cap_usd}</dd></div>
          </dl>
        </div>
        <div className="lg-hero-art">
          <HeroGrid sampleToday={sampleToday} hint={L.grid_hint} />
        </div>
      </section>

      {/* ── Three tracks ─────────────────────────────────────────────── */}
      <section className="lg-sec" aria-labelledby="lg-tracks-h">
        <SecHead id="lg-tracks-h" n="02" title={L.tracks_title} lede={L.tracks_lede} />
        <div className="lg-split" role="img" aria-label={TRACKS.map((t) => `${TRACK_LABEL[t]} ${meta.hours[t]} hours`).join(', ')}>
          {TRACKS.map((t) => (
            <span key={t} data-track={t} style={{ '--share': meta.hours[t] / hours } as CSSProperties}>
              <span className="num">{Math.round((meta.hours[t] / hours) * 100)}%</span>
            </span>
          ))}
        </div>
        <div className="lg-tracks">
          {TRACKS.map((t) => (
            <article key={t} className="lg-track card" data-track={t}>
              <p className="lg-track-head">
                <span className="lg-dot" aria-hidden="true" />
                <span className="lg-track-name">{TRACK_LABEL[t]}</span>
              </p>
              <p className="lg-track-hours"><span className="num">{meta.hours[t]}</span> <span className="muted">hours</span></p>
              <p className="muted">{data.about.tracks[t]}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── The path ─────────────────────────────────────────────────── */}
      <section className="lg-sec" aria-labelledby="lg-path-h">
        <SecHead id="lg-path-h" n="03" title={fill(L.path_title, vars)} lede={L.path_lede}
          aside={<Link to={{ name: 'plan' }} className="lg-more">Full plan<Icon name="arrow-right" size={14} /></Link>} />
        <ol className="lg-path list-plain">
          {data.weeks.map((w) => {
            const project = data.projects.find((p) => p.id === w.project);
            const len = w.end - w.start + 1;
            return (
              <li key={w.id} className={w.race ? 'is-race' : !w.number ? 'is-final' : undefined}>
                <Link to={{ name: 'week', week: w.id }} className="lg-stop">
                  <span className="lg-stop-top">
                    <span className="lg-stop-short num">{w.short}</span>
                    <span className="lg-stop-days num">{len > 1 ? `Days ${w.start}–${w.end}` : `Day ${w.start}`}</span>
                  </span>
                  <span className="lg-stop-title">{w.title}</span>
                  <span className="lg-stop-cells" aria-hidden="true">
                    {Array.from({ length: len }, (_, i) => {
                      const d = w.start + i;
                      return <span key={d} className="day" data-state={w.race ? 'rest' : 'future'} data-checkpoint={data.checkpoints.some((c) => c.day === d) ? '' : undefined} />;
                    })}
                  </span>
                  {project && <span className="lg-stop-proj"><Icon name="hammer" size={12} />Core {project.number}</span>}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ── A day ────────────────────────────────────────────────────── */}
      <section className="lg-sec" aria-labelledby="lg-day-h">
        <SecHead id="lg-day-h" n="04" title={L.day_title} lede={L.day_lede} />
        <DayPreview note={L.day_note} />
      </section>

      {/* ── Practice ─────────────────────────────────────────────────── */}
      <section className="lg-sec" aria-labelledby="lg-practice-h">
        <SecHead id="lg-practice-h" n="05" title={L.practice_title} lede={L.practice_lede} />
        <Previews features={L.features} />
      </section>

      {/* ── Projects ─────────────────────────────────────────────────── */}
      <section className="lg-sec" aria-labelledby="lg-ship-h">
        <SecHead id="lg-ship-h" n="06" title={L.ship_title} lede={data.copy.projects_intro}
          aside={<Link to={{ name: 'projects' }} className="lg-more">All projects<Icon name="arrow-right" size={14} /></Link>} />
        <ol className="lg-ship list-plain">
          {data.projects.map((p) => (
            <li key={p.id}>
              <Link to={{ name: 'project', id: p.id }} className="lg-proj card card-interactive">
                <span className="lg-proj-n num" aria-hidden="true">{String(p.number).padStart(2, '0')}</span>
                <span className="lg-proj-weeks eyebrow">Core {p.number} · Weeks {p.weeks}</span>
                <span className="lg-proj-title">{p.title}</span>
                <span className="lg-proj-proves muted">{p.proves}</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="lg-deliv">
          <span className="eyebrow">Each ships with</span>
          {data.deliverables.map((d) => <span key={d} className="lg-deliv-item"><Icon name="check" size={14} />{d}</span>)}
        </p>
      </section>

      {/* ── Fork ─────────────────────────────────────────────────────── */}
      <section className="lg-sec lg-fork" aria-labelledby="lg-fork-h">
        <div className="lg-fork-text">
          <SecHead id="lg-fork-h" n="07" title={L.fork_title} lede={L.fork_lede} />
          <ol className="lg-fork-steps list-plain">
            <li><span className="num">1</span>Fork <a href={meta.repo} target="_blank" rel="noopener">the repository<span className="visually-hidden"> (opens in a new tab)</span></a></li>
            <li><span className="num">2</span>Edit <code>data/roadmap.yaml</code></li>
            <li><span className="num">3</span>Run <code>npm test</code> to validate it</li>
            <li><span className="num">4</span>Deploy the static <code>dist/</code></li>
          </ol>
          <div className="row">
            <Link to={{ name: 'fork' }} className={buttonClass('primary')}>Read the fork guide<Icon name="arrow-right" size={16} /></Link>
            <a href={`${meta.repo}/fork`} target="_blank" rel="noopener" className={buttonClass('ghost')}><Icon name="github" size={16} />Fork on GitHub<span className="visually-hidden"> (opens in a new tab)</span></a>
          </div>
        </div>
        <pre className="lg-yaml" aria-label="An excerpt of data/roadmap.yaml"><code>
          <span className="c"># data/roadmap.yaml</span>{'\n'}
          <span className="k">meta</span>:{'\n'}
          {'  '}<span className="k">name</span>: <span className="s">{meta.name}</span>{'\n'}
          {'  '}<span className="k">title</span>: <span className="s">{meta.title}</span>{'\n'}
          {'  '}<span className="k">days</span>: <span className="n">{meta.days}</span>{'\n'}
          {'  '}<span className="k">hours</span>: {'{ '}learn: <span className="n">{meta.hours.learn}</span>, build: <span className="n">{meta.hours.build}</span>, interview: <span className="n">{meta.hours.interview}</span>{' }'}{'\n'}
          <span className="k">weeks</span>:{'\n'}
          {numbered.slice(0, 2).map((w) => (
            <span key={w.id}>{'  '}- <span className="k">id</span>: <span className="s">{w.id}</span>{'\n'}{'    '}<span className="k">title</span>: <span className="s">{w.title}</span>{'\n'}</span>
          ))}
          {'  '}<span className="c"># … {data.weeks.length - 2} more</span>
        </code></pre>
      </section>

      {/* ── Creator ──────────────────────────────────────────────────── */}
      <CreatorCard title={L.creator_title} />

      {/* ── Closing ──────────────────────────────────────────────────── */}
      <section className="lg-end bg-grid" aria-labelledby="lg-end-h">
        <h2 id="lg-end-h" className="lg-end-title">{L.closing_title}</h2>
        <p className="lg-end-body">{fill(L.closing_body, vars)}</p>
        <div className="row lg-end-ctas" ref={endCta}>
          <Button variant="primary" size="lg" iconEnd="arrow-right" onClick={tryIt}>{tryLabel}</Button>
          <Link className={buttonClass('ghost', 'lg')} to={{ name: 'about' }}>About the plan</Link>
        </div>
      </section>

      <div className="lg-sticky js-only" data-show={sticky ? '' : undefined} aria-hidden={!sticky}>
        <Button variant="signal" iconEnd="arrow-right" onClick={tryIt} tabIndex={sticky ? 0 : -1}>{workspace ? 'Open Today' : 'Try it free'}</Button>
      </div>
    </div>
  );
}

function SecHead({ id, n, title, lede, aside }: { id: string; n: string; title: string; lede?: string; aside?: React.ReactNode }) {
  return (
    <header className="lg-sec-head">
      <div>
        <p className="eyebrow lg-sec-n" aria-hidden="true">{n}</p>
        <h2 id={id} className="lg-sec-title">{title}</h2>
        {lede && <p className="lg-sec-lede">{lede}</p>}
      </div>
      {aside}
    </header>
  );
}

/** Split the headline around its day count so the number can be set as a display numeral. */
function splitAround(s: string, token: string): [string, string | null] {
  const i = s.indexOf(token);
  return i < 0 ? [s, null] : [s.slice(0, i), s.slice(i + token.length)];
}

/** Mobile sticky "Try it" bar: shown once the hero CTA has scrolled away, hidden again near the closing CTA. */
function useStickyCta(refs: React.RefObject<HTMLElement | null>[]) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => {
      const hero = refs[0].current?.getBoundingClientRect();
      const end = refs[1].current?.getBoundingClientRect();
      setShow(!!hero && hero.bottom < 0 && !!end && end.top > innerHeight);
    };
    on();
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); };
  }, []);
  return show;
}
