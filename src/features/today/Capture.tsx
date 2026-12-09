// The day's capture: `note:{day}` with a debounced save (as NoteBox) plus prompt chips from
// roadmap `reviews.daily`. A chip inserts a labelled line ("Learned: ") at the end and focuses the box.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { noteText } from '../../lib/store.ts';

export type CaptureHandle = { focus: () => void };
// "dr-learned" → "Learned". Ids are stable content keys, so the chip label follows the yaml.
const chipLabel = (id: string) => { const w = id.replace(/^[a-z]+-/, '').replace(/-/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1); };

export const DayCapture = forwardRef<CaptureHandle, { day: number; compact?: boolean }>(function DayCapture({ day, compact }, ref) {
  const { items, actions, data, plan, today, status, mode } = useHub();
  const value = noteText(items[`note:${day}`]);
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState<'idle' | 'pending' | 'saved'>('idle');
  const [hint, setHint] = useState<string | null>(null);
  const pending = useRef<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const savedDay = useRef(day);
  useImperativeHandle(ref, () => ({ focus: () => box.current?.focus() }), []);

  // Flush when the day changes or on unmount; take outside changes only while nothing is unsaved.
  useEffect(() => {
    if (pending.current !== null && savedDay.current !== day) { actions.setNote(savedDay.current, pending.current); pending.current = null; }
    savedDay.current = day;
  }, [day]);
  useEffect(() => { if (pending.current === null) setText(value); }, [value, day]);
  useEffect(() => {
    if (pending.current === null) return;
    const t = setTimeout(() => {
      if (pending.current !== null) actions.setNote(savedDay.current, pending.current);
      pending.current = null;
      setSaved('saved');
    }, 600);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => () => { if (pending.current !== null) actions.setNote(savedDay.current, pending.current); }, []);

  const change = (t: string) => { pending.current = t; setSaved('pending'); setText(t); };
  const insert = (label: string, prompt: string) => {
    const lead = text && !text.endsWith('\n') ? '\n' : '';
    const next = `${text}${lead}${label}: `;
    change(next);
    setHint(prompt);
    requestAnimationFrame(() => { const b = box.current; if (b) { b.focus(); b.setSelectionRange(next.length, next.length); } });
  };

  const prompts = data.reviews?.daily ?? [];
  const isToday = day === today && status === 'during' && mode !== 'public';
  const sample = data.copy.log_sample;
  return (
    <section className="today-sec today-capture" aria-labelledby="cap-h">
      <div className="today-sec-head">
        <h2 id="cap-h" className="today-h2">{isToday ? 'Capture' : `Day ${day} capture`}</h2>
        <span className="notebox-status hint" aria-live="polite">{saved === 'saved' ? 'Saved' : saved === 'pending' ? 'Saving…' : ''}</span>
      </div>
      {prompts.length > 0 && (
        <div className="today-chips" role="group" aria-label="Prompts">
          {prompts.map((p) => (
            <button key={p.id} type="button" className="chip chip-outline chip-plain today-prompt" title={p.prompt} onClick={() => insert(chipLabel(p.id), p.prompt)}>
              <span aria-hidden="true">+</span> {chipLabel(p.id)}
            </button>
          ))}
        </div>
      )}
      {hint && <p className="today-prompt-q">{hint}</p>}
      <label htmlFor={`cap-${day}`} className="visually-hidden">Log for day {day}, {plan.fmtLong(day)}</label>
      <textarea id={`cap-${day}`} ref={box} className="textarea today-note" rows={compact ? 3 : 4} maxLength={5000} value={text}
        placeholder={sample ?? 'What did you learn? What broke? What is next?'} onChange={(e) => change(e.target.value)} />
      <p className="hint">Saved to the day {day} log as you type.<span className="hide-sm"> Quick capture: press <kbd>C</kbd> anywhere.</span></p>
    </section>
  );
});
