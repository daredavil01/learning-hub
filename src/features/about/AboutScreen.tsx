// /about: what the plan is (constraints, tracks, daily rhythm), where progress is saved in each mode,
// licences and credits, and the creator (#creator, the target of the old /about#creator links).
import { useEffect, type CSSProperties } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { supabase } from '../../lib/store.ts';
import type { Track } from '../../lib/plan.ts';
import { Badge, Button, Icon, PageHeader, TRACK_LABEL, buttonClass, type IconName } from '../../ui/index.ts';
import { ABOUT as A } from './copy.ts';
import { CreatorSection } from './Creator.tsx';

const TRACKS: Track[] = ['learn', 'build', 'interview'];
const SECTIONS = [
  ['shape', 'The shape of it'],
  ['tracks', 'Tracks'],
  ['rhythm', 'Daily rhythm'],
  ['progress', 'Your progress'],
  ['licences', 'Licences'],
  ['creator', 'Created by'],
] as const;

/** Scroll to the URL's #fragment after the router has reset the scroll position. */
export function useHashScroll() {
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60);
    return () => clearTimeout(t);
  }, []);
}

export function AboutScreen() {
  const { data, mode, actions } = useHub();
  const { meta, about } = data;
  const hours = meta.hours.learn + meta.hours.build + meta.hours.interview;
  const planUrl = `${meta.repo}/blob/main/${encodeURIComponent(meta.plan_doc)}`;
  useHashScroll();

  return (
    <div className="ab">
      <PageHeader
        eyebrow={meta.title}
        title={`About ${meta.name}`}
        lede={about.intro}
        actions={mode === 'public'
          ? <Button variant="primary" iconEnd="arrow-right" onClick={() => actions.startDemo({ onboarding: true })}>Try it free</Button>
          : <Link to={{ name: 'today' }} className={buttonClass('primary')}>Open Today</Link>}
      />

      <div className="ab-layout">
        <nav className="ab-toc" aria-label="On this page">
          <p className="eyebrow">On this page</p>
          <ul className="list-plain">
            {SECTIONS.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
          </ul>
        </nav>

        <div className="ab-main">
          {/* ── Shape ── */}
          <section id="shape" className="ab-sec" aria-labelledby="ab-shape-h">
            <h2 id="ab-shape-h" className="ab-h2">{A.shape_title}</h2>
            <div className="ab-stats">
              <Stat n={meta.days} label="days" />
              <Stat n={data.weeks.filter((w) => w.number).length} label="themed weeks" />
              <Stat n={hours} label="hours, about" />
              <Stat n={data.projects.length} label="projects" />
              <Stat n={data.checkpoints.length} label="checkpoints" />
            </div>
            <dl className="ab-spec">
              {about.constraints.map((c) => (
                <div key={c.label}><dt>{c.label}</dt><dd>{c.value}</dd></div>
              ))}
            </dl>
            <p className="ab-inline-links">
              <a href={planUrl} target="_blank" rel="noopener"><Icon name="book" size={16} />Read the full plan document<span className="visually-hidden"> (opens in a new tab)</span></a>
              <Link to={{ name: 'plan' }}><Icon name="plan" size={16} />Browse the plan week by week</Link>
            </p>
          </section>

          {/* ── Tracks ── */}
          <section id="tracks" className="ab-sec" aria-labelledby="ab-tracks-h">
            <h2 id="ab-tracks-h" className="ab-h2">{A.tracks_title}</h2>
            <ul className="ab-tracks list-plain">
              {TRACKS.map((t) => (
                <li key={t} data-track={t}>
                  <p className="ab-track-name"><span className="ab-dot" aria-hidden="true" />{TRACK_LABEL[t]}<span className="num">{meta.hours[t]} h</span></p>
                  <p className="muted">{about.tracks[t]}</p>
                  <div className="ab-track-bar" aria-hidden="true"><span style={{ '--v': meta.hours[t] / Math.max(...TRACKS.map((x) => meta.hours[x])) } as CSSProperties} /></div>
                </li>
              ))}
            </ul>
          </section>

          {/* ── Rhythm ── */}
          <section id="rhythm" className="ab-sec" aria-labelledby="ab-rhythm-h">
            <h2 id="ab-rhythm-h" className="ab-h2">{A.rhythm_title}</h2>
            <p className="muted ab-sec-lede">{A.rhythm_lede}</p>
            <div className="ab-rhythm">
              <Rhythm label={data.copy.weekday_label} list={about.rhythm.weekdays}
                blocks={[
                  { track: 'learn', min: data.blocks.weekday.learn_min, name: 'Learn' },
                  { track: 'build', min: data.blocks.weekday.build_min, name: 'Build' },
                  { track: undefined, min: data.blocks.weekday.capture.min, name: 'Capture' },
                ]} />
              <Rhythm label={data.copy.weekend_label} list={about.rhythm.weekends}
                blocks={data.blocks.weekend.map((b) => ({ track: b.kind, min: b.min, name: TRACK_LABEL[b.kind] }))} />
            </div>
          </section>

          {/* ── Progress ── */}
          <section id="progress" className="ab-sec" aria-labelledby="ab-progress-h">
            <h2 id="ab-progress-h" className="ab-h2">{A.saved_title}</h2>
            <p className="muted ab-sec-lede">{A.saved_lede}</p>
            <ol className="ab-modes list-plain">
              {(['public', 'demo', 'user'] as const).map((m, i) => (
                <li key={m} className={mode === m ? 'is-current' : undefined} aria-current={mode === m ? 'true' : undefined}>
                  <p className="ab-mode-head">
                    <Icon name={(['eye', 'monitor', 'user'] as IconName[])[i]} size={18} />
                    <strong>{A.modes[m].title}</strong>
                    {mode === m && <Badge tone="info">You are here</Badge>}
                  </p>
                  <p className="muted">{A.modes[m].body}</p>
                  {m === 'demo' && mode === 'public' && <button type="button" className="link-btn" onClick={() => actions.startDemo({ onboarding: true })}>Try the demo</button>}
                  {m === 'user' && mode !== 'user' && supabase && <button type="button" className="link-btn" onClick={() => actions.open('signin')}>{mode === 'demo' ? 'Save to an account' : 'Sign in'}</button>}
                </li>
              ))}
            </ol>
            <p className="ab-note"><Icon name="sparkles" size={16} />{A.planned}</p>
          </section>

          {/* ── Licences ── */}
          <section id="licences" className="ab-sec" aria-labelledby="ab-lic-h">
            <h2 id="ab-lic-h" className="ab-h2">{A.licence_title}</h2>
            <ul className="ab-lic list-plain">
              {A.licences.map((l) => (
                <li key={l.label}>
                  <span className="eyebrow">{l.label}</span>
                  <a href={l.url} target="_blank" rel="noopener license" className="ab-lic-v">{l.value}<span className="visually-hidden"> (opens in a new tab)</span></a>
                </li>
              ))}
            </ul>
            <p className="muted">{A.credits}</p>
            <p className="ab-inline-links">
              <a href={meta.repo} target="_blank" rel="noopener"><Icon name="github" size={16} />Source on GitHub<span className="visually-hidden"> (opens in a new tab)</span></a>
              <Link to={{ name: 'fork' }}><Icon name="fork" size={16} />Make it yours</Link>
            </p>
          </section>

          <CreatorSection />
        </div>
      </div>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return <p className="ab-stat"><span className="num">{n}</span><span>{label}</span></p>;
}

function Rhythm({ label, list, blocks }: { label: string; list: string[]; blocks: { track?: Track; min: number; name: string }[] }) {
  const total = blocks.reduce((s, b) => s + b.min, 0);
  return (
    <div className="ab-rhythm-col card">
      <h3 className="h4">{label}</h3>
      <div className="ab-rbar" role="img" aria-label={blocks.map((b) => `${b.name} ${b.min} minutes`).join(', ')}>
        {blocks.map((b, i) => (
          <span key={i} data-track={b.track} className={b.track ? undefined : 'is-capture'} style={{ '--share': b.min / total } as CSSProperties}>
            <span className="num">{b.min}m</span>
          </span>
        ))}
      </div>
      <ul className="ab-rlist list-plain">
        {list.map((r) => <li key={r}>{r}</li>)}
      </ul>
    </div>
  );
}
