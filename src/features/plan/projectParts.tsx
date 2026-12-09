// Pieces shared by the Projects list and the project page: README checklist (copy as Markdown),
// background (existing projects + idea verdicts), inline-editable project fields, rubric self-ratings.
import { useEffect, useId, useRef, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import type { Project, Rubric } from '../../lib/roadmap.ts';
import { stamp } from '../../lib/store.ts';
import { Button, Icon } from '../../ui/index.ts';
import { isPersonal, projectField, rubricLevel } from './model.ts';

export function readmeMarkdown(hub: ReturnType<typeof useHub>, p?: Project) {
  const { data } = hub;
  const lines: string[] = [];
  if (p) {
    lines.push(`# ${p.title.replace(/^"|"$/g, '')}`, '', p.summary, '');
    const repo = projectField(hub, p.id, 'repo'), demo = projectField(hub, p.id, 'demo'), result = projectField(hub, p.id, 'result');
    if (repo || demo || result) {
      if (demo) lines.push(`- Live demo: ${demo}`);
      if (repo) lines.push(`- Repo: ${repo}`);
      if (result) lines.push(`- Result: ${result}`);
      lines.push('');
    }
  }
  data.readme_template.forEach((t, i) => lines.push(`## ${i + 1}. ${t}`, '', '_TODO_', ''));
  return lines.join('\n').trimEnd() + '\n';
}

export function ReadmeCard({ project }: { project?: Project }) {
  const hub = useHub();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(readmeMarkdown(hub, project));
      setCopied(true);
      hub.actions.toast('README skeleton copied as Markdown', { tone: 'success' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      hub.actions.toast("Couldn't copy. Select the text and copy it instead.", { tone: 'error' });
    }
  };
  return (
    <section className="card plan-readme" aria-labelledby="readme-h">
      <div className="plan-section-head">
        <h2 className="h4" id="readme-h">README checklist</h2>
        <Button size="sm" icon={copied ? 'check' : 'copy'} onClick={copy}>{copied ? 'Copied' : 'Copy as Markdown'}</Button>
      </div>
      <p className="muted plan-small">Your interview script in {hub.data.readme_template.length} parts. {project ? 'The copy includes your links.' : ''}</p>
      <ol className="plan-readme-list list-plain">
        {hub.data.readme_template.map((t, i) => <li key={i}><span className="plan-obj-n num">{i + 1}</span><span>{t}</span></li>)}
      </ol>
    </section>
  );
}

export function Background({ project }: { project?: Project }) {
  const { data } = useHub();
  const tag = project ? `Core ${project.number}` : '';
  const sort = <T,>(list: T[], text: (x: T) => string) => (tag ? [...list].sort((a, b) => Number(text(b).includes(tag)) - Number(text(a).includes(tag))) : list);
  const existing = sort(data.existing_projects, (e) => e.role);
  const ideas = sort(data.ideas, (e) => e.verdict);
  return (
    <details className="card plan-bg">
      <summary><span className="h4">Background</span><span className="subtle plan-small">What already exists, and ideas weighed after research</span><Icon name="chevron-down" size={18} /></summary>
      <div className="plan-bg-body">
        <h3 className="eyebrow">Already built · {existing.length}</h3>
        <ul className="list-plain plan-bg-list">
          {existing.map((e) => (
            <li key={e.name} data-match={tag && e.role.includes(tag) ? '' : undefined}>
              <strong>{e.name}</strong><span className="muted">{e.what}</span><span className="plan-bg-tag">{e.role}</span>
            </li>
          ))}
        </ul>
        <h3 className="eyebrow">Ideas after research · {ideas.length}</h3>
        <ul className="list-plain plan-bg-list">
          {ideas.map((e) => (
            <li key={e.name} data-match={tag && e.verdict.includes(tag) ? '' : undefined}><strong>{e.name}</strong><span className="muted">{e.verdict}</span></li>
          ))}
        </ul>
      </div>
    </details>
  );
}

const FIELD_META = {
  repo: { label: 'Repository', placeholder: 'https://github.com/you/project', icon: 'github', url: true },
  demo: { label: 'Live demo', placeholder: 'https://…', icon: 'external', url: true },
  result: { label: 'Headline result', placeholder: 'e.g. faithfulness 0.71 → 0.88 at $0.004/query', icon: 'target', url: false },
} as const;
type Field = keyof typeof FIELD_META;

/** Inline-editable project field (`project:{id}.{field}` → string). Saves on Enter or blur; Esc cancels. */
export function ProjectField({ projectId, field }: { projectId: string; field: Field }) {
  const hub = useHub();
  const meta = FIELD_META[field];
  const value = projectField(hub, projectId, field);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);

  const start = () => hub.actions.requireWorkspace(() => { setDraft(value); setError(''); setEditing(true); });
  const save = () => {
    const v = draft.trim();
    if (v && meta.url && !/^https?:\/\/\S+\.\S+/.test(v)) { setError('Enter a full link starting with https://'); return; }
    setEditing(false);
    if (v === value) return;
    if (v) hub.actions.set('project', `${projectId}.${field}`, v, { revert: false });
    else hub.actions.remove('project', `${projectId}.${field}`);
  };
  return (
    <div className="plan-field">
      <span className="plan-field-icon" aria-hidden="true"><Icon name={meta.icon} size={16} /></span>
      <div className="plan-field-main">
        <label className="plan-field-label" htmlFor={id}>{meta.label}</label>
        {editing ? (
          <>
            <input ref={input} id={id} className="input" value={draft} placeholder={meta.placeholder} inputMode={meta.url ? 'url' : 'text'}
              aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-e` : undefined}
              onChange={(e) => { setDraft(e.target.value); setError(''); }} onBlur={save}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { e.preventDefault(); setEditing(false); } }} />
            {error && <span id={`${id}-e`} className="plan-field-err">{error}</span>}
          </>
        ) : value ? (
          meta.url ? <a id={id} href={value} target="_blank" rel="noopener" className="plan-field-val">{value.replace(/^https?:\/\//, '')}</a>
            : <span id={id} className="plan-field-val">{value}</span>
        ) : (
          <span id={id} className="plan-field-empty">{isPersonal(hub) ? 'Not added yet' : 'Your link goes here'}</span>
        )}
      </div>
      {!editing && <Button size="sm" variant="ghost" icon={value ? 'pencil' : 'plus'} onClick={start} label={value ? `Edit ${meta.label.toLowerCase()}` : undefined}>{value ? '' : 'Add'}</Button>}
    </div>
  );
}

/** Rubric self-assessment: one radio group per criterion (`rubric:{projectId}.{criterionId}` → { at, level }). */
export function RubricGrid({ rubric }: { rubric: Rubric }) {
  const hub = useHub();
  const levels = hub.data.rubric_levels ?? [];
  return (
    <div className="plan-rubric">
      {rubric.criteria.map((c) => {
        const cur = rubricLevel(hub, rubric.project, c.id);
        const name = `rb-${rubric.project}-${c.id}`;
        return (
          <fieldset key={c.id} className="plan-crit">
            <legend className="plan-crit-h">
              <span>{c.label}</span>
              {cur !== undefined
                ? <span className="plan-crit-now">{levels[cur]?.label}<button type="button" className="link-btn" onClick={() => hub.actions.remove('rubric', `${rubric.project}.${c.id}`)}>Clear<span className="visually-hidden"> rating for {c.label}</span></button></span>
                : <span className="subtle">Not rated</span>}
            </legend>
            <div className="plan-levels">
              {c.levels.map((desc, i) => (
                <label key={i} className="plan-level" data-on={cur === i || undefined} data-below={cur !== undefined && i < cur ? '' : undefined}>
                  <input type="radio" name={name} className="visually-hidden" checked={cur === i}
                    onChange={() => hub.actions.set('rubric', `${rubric.project}.${c.id}`, stamp({ level: i }))} />
                  <span className="plan-level-k"><span className="plan-level-pip" aria-hidden="true" />{levels[i]?.label ?? `Level ${i + 1}`}</span>
                  <span className="plan-level-d">{desc}</span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
