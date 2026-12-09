// STAR story bank: 8 slots from roadmap.yaml `stars`, inline editor (no modal), `star:{id}` rows.
// Samples fill a slot until you write your own and never count as written. Written stories become review cards (s:{id}).
import { useEffect, useRef, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link, useRouter } from '../../app/router.tsx';
import type { Star } from '../../lib/roadmap.ts';
import { stamp } from '../../lib/store.ts';
import { Badge, Button, buttonClass, Icon, Kbd, mod, PageHeader, Ring } from '../../ui/index.ts';
import { starOf, type StarValue } from './deck.ts';
import { PracticeNav } from './shared.tsx';

const PARTS = [
  { k: 's', label: 'Situation', hint: 'Where and when. One or two sentences.' },
  { k: 't', label: 'Task', hint: 'What you were responsible for.' },
  { k: 'a', label: 'Action', hint: 'What you did, with the trade-offs you weighed.' },
  { k: 'r', label: 'Result', hint: 'The outcome, with a real number.' },
] as const;
type Fields = Required<Omit<StarValue, 'at'>>;
const EMPTY: Fields = { title: '', tags: '', s: '', t: '', a: '', r: '' };
export const hasNumber = (r?: string) => !!r && /\d/.test(r) && !/replace with your number/i.test(r);

export function StoriesScreen() {
  const hub = useHub();
  const { search, setSearch } = useRouter();
  const edit = search.get('edit');
  const own = (id: string) => starOf(hub.get('star', id));
  const written = hub.data.stars.filter((s) => own(s.id)).length;
  const total = hub.data.stars.length;
  const withNumbers = hub.data.stars.filter((s) => hasNumber(own(s.id)?.r)).length;

  return (
    <div className="stack-lg pr-page">
      <PracticeNav />
      <PageHeader eyebrow="Practice · Behavioural" title="STAR stories" lede={hub.data.copy.stars_intro}
        actions={
          <div className="pr-stories-meter">
            <Ring value={written / total} size={52} label={`${written} of ${total} stories written`} track="interview">{written}</Ring>
            <div className="stack-sm">
              <span className="num"><strong>{written} / {total}</strong> written</span>
              <span className="subtle num">{withNumbers} with a number</span>
            </div>
          </div>
        } />
      {written > 0 && (
        <p className="row pr-stories-drill">
          <Link to="/practice/review?deck=s&start=1" className="btn btn-primary"><Icon name="layers" size={16} />Drill my stories</Link>
          <span className="subtle">Each written story is a review card: tell it out loud, then compare.</span>
        </p>
      )}
      <ol className="pr-stories list-plain">
        {hub.data.stars.map((slot, i) => (
          <StoryTile key={slot.id} slot={slot} n={i + 1} own={own(slot.id)} editing={edit === slot.id}
            onEdit={() => setSearch({ edit: slot.id })} onClose={() => setSearch({ edit: null })} />
        ))}
      </ol>
    </div>
  );
}

function StoryTile({ slot, n, own, editing, onEdit, onClose }: { slot: Star; n: number; own?: StarValue; editing: boolean; onEdit: () => void; onClose: () => void }) {
  const story = own ?? slot.sample;
  const isSample = !own && !!slot.sample;
  const editBtn = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(editing);
  useEffect(() => {
    if (wasEditing.current && !editing) editBtn.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  if (editing) return <li className="pr-story is-editing" id={`story-${slot.id}`}><StoryEditor slot={slot} n={n} own={own} onClose={onClose} /></li>;
  const fill = PARTS.map((p) => !!story?.[p.k]?.trim());
  return (
    <li className={`pr-story card ${!story ? 'is-empty' : ''} ${isSample ? 'is-sample' : ''}`} id={`story-${slot.id}`}>
      <div className="pr-story-head">
        <span className="eyebrow">Story {n}</span>
        {isSample && <Badge tone="info">Sample</Badge>}
        {own && hasNumber(own.r) && <Badge tone="success">Has a number</Badge>}
      </div>
      <p className="pr-story-prompt">{slot.prompt}</p>
      {story ? (
        <>
          <h2 className="pr-story-title">{story.title || slot.prompt}</h2>
          {story.tags && <p className="subtle pr-story-tags">{story.tags}</p>}
          <dl className="pr-story-star">
            {PARTS.map((p) => (
              <div key={p.k}><dt>{p.k.toUpperCase()}</dt><dd>{story[p.k]?.trim() || <span className="subtle">—</span>}</dd></div>
            ))}
          </dl>
        </>
      ) : (
        <p className="subtle pr-story-empty">Not written yet. A real story with a real number beats any template.</p>
      )}
      <div className="pr-story-foot">
        <span className="pr-fill" role="img" aria-label={`${fill.filter(Boolean).length} of 4 parts written`}>
          {PARTS.map((p, i) => <span key={p.k} className={`pr-fill-cell ${fill[i] && !isSample ? 'is-on' : ''}`} aria-hidden="true">{p.k.toUpperCase()}</span>)}
        </span>
        <button ref={editBtn} type="button" className={buttonClass(own ? 'ghost' : 'secondary', 'sm')} onClick={onEdit}
          ><Icon name={own ? 'pencil' : 'plus'} size={16} />{own ? 'Edit' : isSample ? 'Write yours' : 'Write story'}<span className="visually-hidden">: story {n}, {slot.prompt}</span></button>
      </div>
    </li>
  );
}

function StoryEditor({ slot, n, own, onClose }: { slot: Star; n: number; own?: StarValue; onClose: () => void }) {
  const hub = useHub();
  const [v, setV] = useState<Fields>({ ...EMPTY, ...(own ?? {}) } as Fields);
  const title = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLFormElement>(null);
  useEffect(() => {
    title.current?.focus();
    root.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  const empty = Object.entries(v).every(([, x]) => !x.trim());
  const dirty = JSON.stringify({ ...EMPTY, ...(own ?? {}), at: undefined }) !== JSON.stringify({ ...v, at: undefined });

  const save = () => {
    const clean = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()])) as Fields;
    if (empty) hub.actions.remove('star', slot.id);
    else hub.actions.set('star', slot.id, stamp(clean), { revert: false });
    hub.actions.toast(empty ? 'Story cleared' : own ? 'Story saved' : 'Story saved · it joins your review deck', { tone: 'success' });
    onClose();
  };
  const cancel = () => {
    if (dirty && !confirm('Discard your changes to this story?')) return;
    onClose();
  };
  const field = (k: keyof Fields) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }) });

  return (
    <form ref={root} className="pr-editor card" aria-labelledby={`ed-${slot.id}`}
      onSubmit={(e) => { e.preventDefault(); save(); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
      }}>
      <div className="pr-editor-head">
        <div className="stack-sm">
          <p className="eyebrow">Story {n} · editing</p>
          <h2 className="h3" id={`ed-${slot.id}`}>{slot.prompt}</h2>
        </div>
        {slot.sample && empty && (
          <Button size="sm" icon="copy" onClick={() => setV({ ...EMPTY, ...slot.sample!, r: '' })}>Start from the sample</Button>
        )}
      </div>
      <div className="pr-editor-grid">
        <label className="stack-sm"><span className="pr-label">Title</span>
          <input ref={title} className="input" maxLength={200} placeholder={slot.sample?.title ?? 'A short, memorable name'} {...field('title')} /></label>
        <label className="stack-sm"><span className="pr-label">Themes</span>
          <input className="input" maxLength={200} placeholder={slot.sample?.tags ?? 'e.g. Ownership · Technical depth'} {...field('tags')} /></label>
        {PARTS.map((p) => (
          <label key={p.k} className="stack-sm pr-editor-part">
            <span className="pr-label"><span className="pr-letter" aria-hidden="true">{p.k.toUpperCase()}</span>{p.label} <span className="subtle">· {p.hint}</span></span>
            <textarea className="textarea" rows={p.k === 'a' ? 4 : 3} maxLength={1500} placeholder={slot.sample?.[p.k]} {...field(p.k)} />
            {p.k === 'r' && v.r.trim() && !hasNumber(v.r) && <span className="pr-warn"><Icon name="info" size={14} />Add a number: latency, cost, eval score, time saved.</span>}
          </label>
        ))}
      </div>
      <div className="pr-editor-foot">
        <span className="subtle hide-sm"><Kbd>{mod()}</Kbd>+<Kbd>Enter</Kbd> save · <Kbd>Esc</Kbd> cancel</span>
        <div className="row">
          {own && <Button variant="ghost" icon="trash" onClick={() => { if (confirm('Clear this story? The slot goes back to its prompt.')) { hub.actions.remove('star', slot.id); onClose(); } }}>Clear</Button>}
          <Button onClick={cancel}>Cancel</Button>
          <Button type="submit" variant="primary" icon="check">Save story</Button>
        </div>
      </div>
    </form>
  );
}
