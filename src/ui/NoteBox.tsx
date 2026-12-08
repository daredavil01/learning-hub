// Textarea that saves after a pause (600 ms) and on unmount, so typing does not write every keystroke.
// Outside changes (e.g. data loaded after sign-in) are taken only while nothing is unsaved.
//
// <NoteBox value={noteText(items['note:17'])} onSave={(t) => actions.setNote(17, t)} label="Log for day 17" />
import { useEffect, useRef, useState } from 'react';

type Props = {
  value: string;
  onSave: (text: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
  rows?: number;
  maxLength?: number;
  hideLabel?: boolean;
};

export function NoteBox({ value, onSave, label, placeholder, className = '', rows = 4, maxLength = 5000, hideLabel = true }: Props) {
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState<'idle' | 'pending' | 'saved'>('idle');
  const pending = useRef<string | null>(null);
  const save = useRef(onSave);
  save.current = onSave;

  useEffect(() => {
    if (pending.current === null) setText(value);
  }, [value]);
  useEffect(() => {
    if (pending.current === null) return;
    const t = setTimeout(() => {
      if (pending.current !== null) save.current(pending.current);
      pending.current = null;
      setSaved('saved');
    }, 600);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => () => {
    if (pending.current !== null) save.current(pending.current);
  }, []);

  return (
    <div className="notebox">
      <label className={hideLabel ? 'visually-hidden' : 'label'}>
        {label}
      </label>
      <textarea
        className={`textarea ${className}`}
        value={text}
        aria-label={label}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        onChange={(e) => {
          pending.current = e.target.value;
          setSaved('pending');
          setText(e.target.value);
        }}
      />
      <span className="notebox-status hint" aria-live="polite">{saved === 'saved' ? 'Saved' : saved === 'pending' ? 'Saving…' : ''}</span>
    </div>
  );
}
