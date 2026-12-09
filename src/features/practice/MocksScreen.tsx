// Mock interviews: tick `mock:{id}` (toggle writes { at }), optional scorecard stored on the same row:
// { at, scores: { dimension: 1–4 } }. Levels are roadmap.yaml `rubric_levels`.
import { useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Badge, Button, Card, Checkbox, Icon, PageHeader } from '../../ui/index.ts';
import { copyText, mockDimensions } from './content.ts';
import { PracticeNav } from './shared.tsx';

type MockValue = { at?: string; scores?: Record<string, number> };
const asMock = (v: unknown): MockValue => (v && typeof v === 'object' ? (v as MockValue) : {});

export function MocksScreen() {
  const hub = useHub();
  const done = hub.data.mocks.filter((m) => hub.isOn('mock', m.id)).length;
  return (
    <div className="stack-lg pr-page">
      <PageHeader eyebrow="Practice · Rehearsal" title="Mock interviews"
        lede={copyText(hub.data, 'mocks_intro')}
        actions={<p className="pr-dsa-total"><span className="num pr-dsa-big">{done}</span><span className="num subtle"> / {hub.data.mocks.length}</span><span className="subtle"> done</span></p>} />
      <PracticeNav />
      <ul className="list-plain stack pr-mocks">
        {hub.data.mocks.map((m) => <MockRow key={m.id} id={m.id} title={m.title} when={m.when} />)}
      </ul>
    </div>
  );
}

function MockRow({ id, title, when }: { id: string; title: string; when: string }) {
  const hub = useHub();
  const on = hub.isOn('mock', id);
  const v = asMock(hub.get('mock', id));
  const scores = v.scores ?? {};
  const dims = mockDimensions(hub.data);
  const levels = hub.data.rubric_levels ?? [];
  const [open, setOpen] = useState(false);
  const scored = dims.filter((d) => scores[d.id]).length;
  const avg = scored ? dims.reduce((a, d) => a + (scores[d.id] ?? 0), 0) / scored : 0;
  const weak = dims.filter((d) => scores[d.id] && scores[d.id] <= 2);

  const toggle = (next: boolean) => {
    if (!next && scored && !confirm('Untick this mock? Its scorecard is removed too.')) return;
    hub.actions.toggle('mock', id, next);
    if (next) setOpen(true);
  };
  const score = (dim: string, level: number) => {
    const base = on ? v : { at: new Date().toISOString() };
    hub.actions.set('mock', id, { ...base, at: base.at ?? new Date().toISOString(), scores: { ...scores, [dim]: level } });
  };

  return (
    <li>
      <Card pad="sm" className={`pr-mock ${on ? 'is-done' : ''}`} track="interview">
        <div className="pr-mock-row">
          <Checkbox checked={on} onChange={toggle} label={title} description={when} size="lg" track="interview" />
          <div className="row pr-mock-meta">
            {scored > 0 && <Badge tone={avg >= 3 ? 'success' : 'warn'}>Avg {avg.toFixed(1)} / 4</Badge>}
            <Button variant="ghost" size="sm" iconEnd={open ? 'chevron-up' : 'chevron-down'} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={`mock-${id}`}>
              Scorecard
            </Button>
          </div>
        </div>
        {open && (
          <div className="pr-score" id={`mock-${id}`}>
            {!on && <p className="subtle">Scoring marks the mock as done.</p>}
            {dims.map((d) => (
              <fieldset key={d.id} className="pr-score-row">
                <legend>{d.label}</legend>
                <div className="pr-score-opts">
                  {levels.map((l, i) => (
                    <label key={l.id} className="pr-score-opt">
                      <input type="radio" name={`${id}-${d.id}`} checked={scores[d.id] === i + 1} onChange={() => score(d.id, i + 1)} />
                      <span><span className="num">{i + 1}</span> <span>{l.label}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            {weak.length > 0 && (
              <p className="pr-warn"><Icon name="target" size={14} />Work on: {weak.map((d) => d.label).join(', ')}. Pick a matching interview card in Review and rehearse it again.</p>
            )}
          </div>
        )}
      </Card>
    </li>
  );
}
