// /fork: the forker's guide. Fork and run, rewrite data/roadmap.yaml (with a live summary of what the
// file holds), optional Supabase sign-in (#supabase, the target of the PGRST205 hint), deploy on
// Cloudflare, licences. Code blocks have a copy button once JS is running.
import { useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Icon, PageHeader, buttonClass } from '../../ui/index.ts';
import { FORK } from './copy.ts';
import { useHashScroll } from './AboutScreen.tsx';

/** What each top-level key of roadmap.yaml holds (unknown keys still list with their size). */
const KEYS: Record<string, string> = {
  meta: 'App name, plan title, default start date, days, target hours per track, budget cap, repo URL',
  author: 'The "Created by" section: name, role, bio, links',
  about: 'Intro, constraints, track descriptions, daily rhythm',
  weeks: 'Phases in day order: themes, build steps, project, links. One may be a race (rest days)',
  resources: 'Reading and watching list: week, priority, time, cost, why, licence',
  checkpoints: 'End-of-week checks by day',
  projects: 'Portfolio projects: summary, what each proves, what to study',
  deliverables: 'What every project ships with',
  readme_template: 'The README checklist for each project',
  existing_projects: 'Background: what already exists and where it fits',
  ideas: 'Ideas considered, with a verdict each',
  questions: 'Interview design questions with key points (review cards)',
  dsa: 'DSA topics with problem targets',
  mocks: 'Mock interviews and when',
  interview_loops: 'What current interview loops look like',
  stars: 'Eight STAR story slots with samples',
  costs: 'Running costs',
  ecosystem: 'Dated ecosystem changes that affect the plan',
  blocks: 'Daily block templates (minutes, titles) used to build each day',
  copy: 'Short screen copy',
  week_guides: 'Per week: why it matters, objectives, outcome',
  quizzes: 'Weekly self-check questions',
  glossary: 'Terms with short definitions',
  concepts: 'Concept map nodes and edges',
  rubric_levels: 'Self-rating scale',
  rubrics: 'Per-project rubric criteria',
  reviews: 'Weekly and daily reflection prompts',
  milestones: 'Celebrated milestones and their rules',
};

const sizeOf = (v: unknown) =>
  Array.isArray(v) ? `${v.length} item${v.length === 1 ? '' : 's'}`
    : v && typeof v === 'object' ? `${Object.keys(v).length} field${Object.keys(v).length === 1 ? '' : 's'}` : '';

export function ForkScreen() {
  const { data } = useHub();
  const { meta } = data;
  const repoName = meta.repo.replace(/\/$/, '').split('/').pop() ?? 'learning-hub';
  const ext = <span className="visually-hidden"> (opens in a new tab)</span>;
  useHashScroll();

  return (
    <div className="ab fk">
      <PageHeader
        eyebrow="Fork"
        title="Make it yours"
        lede={FORK.lede}
        actions={<>
          <a href={`${meta.repo}/fork`} target="_blank" rel="noopener" className={buttonClass('primary')}><Icon name="github" size={16} />Fork on GitHub{ext}</a>
          <a href={meta.repo} target="_blank" rel="noopener" className={buttonClass('secondary')}>View source{ext}</a>
        </>}
      >
        <p className="hint fk-time"><Icon name="clock" size={14} />{FORK.time}</p>
      </PageHeader>

      <ol className="fk-steps list-plain">
        <Step n={1} id="run" title="Fork it and run it">
          <p>Fork <a href={meta.repo} target="_blank" rel="noopener">the repository{ext}</a> on GitHub, then clone your fork. Node 22.18 or newer.</p>
          <Code label="Terminal" code={`git clone https://github.com/<you>/${repoName}.git\ncd ${repoName}\nnpm install\nnpm run dev      # http://localhost:4321`} />
          <p className="muted">Without any settings the hub runs in demo mode: everything works, and progress saves in the browser.</p>
        </Step>

        <Step n={2} id="yaml" title={<>Rewrite the plan in <code>data/roadmap.yaml</code></>}>
          <p>It is the only source of plan content. Screens read it; nothing is hard-coded. Start with <code>meta</code> and <code>author</code>, then the weeks.</p>
          <Code label="data/roadmap.yaml" code={`meta:\n  name: ${meta.name}\n  title: ${meta.title}\n  start_date: ${meta.start_date}   # default; each user picks their own\n  days: ${meta.days}\n  hours: { learn: ${meta.hours.learn}, build: ${meta.hours.build}, interview: ${meta.hours.interview} }\n  budget_cap_usd: ${meta.budget_cap_usd}\n  repo: https://github.com/<you>/${repoName}`} />
          <ul className="fk-rules">
            <li><strong>Keep <code>id</code>s stable</strong> once anyone has progress: saved ticks point at them. Add new items instead of renaming.</li>
            <li><strong>No race?</strong> Delete the week with <code>race: true</code>, or keep it: each user can switch it off.</li>
            <li><strong>Link, don't copy</strong> anything with <code>license: link-only</code> (non-commercial repositories).</li>
          </ul>
          <Code label="Check it" code={`npm test        # validates roadmap.yaml (Zod) + plan logic\nnpm run build   # static site in dist/; fails on a bad entry`} />
          <details className="fk-schema">
            <summary>What the file holds today ({Object.keys(data).length} sections)</summary>
            <table>
              <thead><tr><th scope="col">Key</th><th scope="col">Size</th><th scope="col">What it is</th></tr></thead>
              <tbody>
                {Object.entries(data).map(([k, v]) => (
                  <tr key={k}><th scope="row"><code>{k}</code></th><td className="num">{sizeOf(v)}</td><td>{KEYS[k] ?? ''}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </Step>

        <Step n={3} id="supabase" title="Optional: sign-in and sync with Supabase" optional>
          <p>Skip this and visitors still get the full demo. Add it to let people keep progress in an account across devices.</p>
          <ol className="fk-sub">
            <li>Create a Supabase project (the free plan is enough).</li>
            <li>Apply both migrations. They create the <code>progress</code> table with row-level security and the v1 progress kinds.
              <Code label="Terminal" code={`supabase login\nsupabase link --project-ref <your-project-ref>\nsupabase db push    # 0001_progress.sql + 0002_v1_kinds.sql`} />
              Or paste <code>supabase/migrations/0001_progress.sql</code> and then <code>0002_v1_kinds.sql</code> into the SQL Editor.</li>
            <li>Check row-level security. It prints <code>RLS check passed</code> and rolls back its test data.
              <Code label="Terminal" code="supabase db query --linked -f supabase/tests/rls_check.sql" /></li>
            <li>In <strong>Authentication → Sign In / Providers</strong>, keep Email on. Turn <strong>Confirm email</strong> off for instant sign-up, or leave it on for verified addresses.</li>
            <li>In <strong>Authentication → URL Configuration</strong>, set the Site URL and add <code>http://localhost:4321</code> and your domain as redirect URLs.</li>
            <li>Add the project URL and <strong>publishable</strong> key (Project Settings → API Keys) to <code>.env</code>.
              <Code label=".env" code={`PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co\nPUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`} /></li>
          </ol>
          <p className="fk-callout fk-warn"><Icon name="lock" size={16} /><span>Only the publishable key goes here. Everything named <code>PUBLIC_*</code> ships to the browser, so never use the secret or <code>service_role</code> key.</span></p>
          <p className="fk-callout"><Icon name="alert" size={16} /><span>Signed in but saving fails with <code>PGRST205</code> ("Could not find the table")? The migrations have not been applied to this project yet. Apply them (above) to the project your <code>.env</code> points at.</span></p>
        </Step>

        <Step n={4} id="deploy" title="Deploy on Cloudflare">
          <p>The build is a static <code>dist/</code> folder: one HTML file per page, so any static host works. On Cloudflare, connect the repository (Workers &amp; Pages → Create → Import a repository) with:</p>
          <Code label="Build settings" code={`Build command:     npm run build\nOutput directory:  dist`} />
          <p>If you set up Supabase, add <code>PUBLIC_SUPABASE_URL</code> and <code>PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> as build variables in the project's settings (they are read at build time), then redeploy. Every push to <code>main</code> deploys again; add a custom domain when you are ready.</p>
        </Step>

        <Step n={5} id="licence" title="Licences">
          <p>Code is <a href="https://opensource.org/license/mit" target="_blank" rel="noopener">MIT{ext}</a>; notes and plan content are <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0{ext}</a>, so credit the original when you reuse them. Resources stay with their authors: link to them.</p>
          <p className="muted">Questions or a broken link? <a href={`${meta.repo}/issues`} target="_blank" rel="noopener">Open an issue{ext}</a>. More about the plan on the <Link to={{ name: 'about' }}>About page</Link>.</p>
        </Step>
      </ol>
    </div>
  );
}

function Step({ n, id, title, optional, children }: { n: number; id: string; title: React.ReactNode; optional?: boolean; children: React.ReactNode }) {
  return (
    <li id={id} className="fk-step">
      <span className="fk-n num" aria-hidden="true">{String(n).padStart(2, '0')}</span>
      <div className="fk-body">
        <h2 className="fk-title">
          <span className="visually-hidden">Step {n}: </span>{title}
          {optional && <span className="badge fk-opt">Optional</span>}
        </h2>
        {children}
      </div>
    </li>
  );
}

function Code({ code, label }: { code: string; label: string }) {
  const { actions } = useHub();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      actions.toast("Couldn't copy. Select the text and copy it instead.", { tone: 'error' });
    }
  };
  return (
    <div className="fk-code">
      <div className="fk-code-head">
        <span className="eyebrow">{label}</span>
        <button type="button" className="fk-copy js-only" onClick={copy} aria-label={`Copy: ${label}`}>
          <Icon name={copied ? 'check' : 'copy'} size={14} />{copied ? 'Copied' : 'Copy'}
        </button>
        <span className="visually-hidden" aria-live="polite">{copied ? 'Copied to the clipboard' : ''}</span>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}
