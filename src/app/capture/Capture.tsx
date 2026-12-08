// Quick capture (C, mobile +, palette): one line, parsed by src/lib/capture.ts with a live preview chip.
// 45m build · 1.5h learn → hours · $2.40 openai embeddings → spend · stuck: … → tagged log line · else a log line.
// Saves through hub actions (public visitors get "Track this?" first). Toast offers Undo.
import { useState } from 'react';
import { describeCapture, noteLine, parseCapture } from '../../lib/capture.ts';
import { noteText } from '../../lib/store.ts';
import { Button, Dialog, Icon } from '../../ui/index.ts';
import { useHub } from '../hub.tsx';

const EXAMPLES = ['45m build', '1.5h learn', '$2.40 openai embeddings', 'stuck: '];

export function Capture() {
  const { data, plan, today, status, capturePrefill, get, actions } = useHub();
  const [text, setText] = useState(capturePrefill);
  const day = status === 'before' ? 1 : today;
  const c = parseCapture(text, data.copy.budget_providers);
  const preview = describeCapture(c, day);

  const save = () => {
    if (c.kind === 'empty') return;
    actions.close();
    if (c.kind === 'hours') {
      const id = actions.addHours(c.track, c.minutes / 60, { day, src: 'capture' });
      actions.toast(`${preview} · saved`, { tone: 'success', action: { label: 'Undo', run: () => actions.remove('hours', id) } });
      if (c.note) actions.appendNote(day, c.note);
    } else if (c.kind === 'spend') {
      const id = actions.addSpend({ prov: c.provider, amt: c.amount, note: c.note, day });
      actions.toast(`${preview} · saved`, { tone: 'success', action: { label: 'Undo', run: () => actions.remove('spend', id) } });
    } else {
      const before = noteText(get('note', String(day)));
      actions.appendNote(day, noteLine(c));
      actions.toast(`Saved to the day ${day} log`, { tone: 'success', action: { label: 'Undo', run: () => actions.setNote(day, before) } });
    }
  };

  return (
    <Dialog open onClose={() => actions.close()} title="Quick capture" hideTitle className="capture-dlg" size="md" initialFocus="#cap-input">
      <form className="capture" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label htmlFor="cap-input" className="eyebrow">Capture · day {day} · {plan.fmtLong(day)}</label>
        <div className="capture-row">
          <input id="cap-input" className="capture-input" autoComplete="off" value={text} maxLength={500}
            placeholder="What did you learn, build or spend?" aria-describedby="cap-preview" onChange={(e) => setText(e.target.value)} />
          <Button type="submit" variant="primary" disabled={c.kind === 'empty'} icon="arrow-right" label="Save" />
        </div>
        <p id="cap-preview" className="capture-preview" aria-live="polite">
          <Icon name={c.kind === 'hours' ? 'clock' : c.kind === 'spend' ? 'dollar' : c.kind === 'stuck' ? 'alert' : 'note'} size={14} />
          <span>{c.kind === 'empty' ? preview : `→ ${preview}`}</span>
        </p>
        {c.kind === 'empty' && (
          <div className="capture-examples" aria-label="Examples">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" className="chip chip-outline chip-plain" onClick={() => { setText(ex); document.getElementById('cap-input')?.focus(); }}>{ex.trim() || ex}</button>
            ))}
          </div>
        )}
      </form>
    </Dialog>
  );
}
