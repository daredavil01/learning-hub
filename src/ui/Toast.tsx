// Toasts: short confirmations with an optional action (usually Undo). Polite live region; errors use
// role="alert". Each stays ≥ 5 s, pauses while hovered or focused, at most 3 on screen.
//
// const toast = useToast();
// toast('Logged 45 min · Build', { action: { label: 'Undo', run: undo } });
// toast("Couldn't save. Check your connection.", { tone: 'error' });
//
// <ToastProvider> is mounted once by the app shell; screens only call useToast().
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon.tsx';

export type ToastOptions = { tone?: 'info' | 'success' | 'error'; action?: { label: string; run: () => void }; duration?: number };
type Item = ToastOptions & { id: number; message: string };
type Fn = (message: string, options?: ToastOptions) => void;

const Ctx = createContext<Fn>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const toast = useCallback<Fn>((message, options = {}) => {
    const id = ++seq.current;
    setItems((xs) => [...xs.slice(-2), { id, message, ...options }]);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite" aria-relevant="additions">
        {items.map((t) => <ToastView key={t.id} item={t} onDone={() => dismiss(t.id)} />)}
      </div>
    </Ctx.Provider>
  );
}

function ToastView({ item, onDone }: { item: Item; onDone: () => void }) {
  const [paused, setPaused] = useState(false);
  const left = useRef(Math.max(5000, item.duration ?? (item.action ? 6000 : 5000)));
  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const t = setTimeout(onDone, left.current);
    return () => {
      clearTimeout(t);
      left.current -= Date.now() - started;
    };
  }, [paused, onDone]);
  return (
    <div className={`toast toast-${item.tone ?? 'info'}`} role={item.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      {item.tone === 'error' && <Icon name="alert" size={16} />}
      {item.tone === 'success' && <Icon name="check-circle" size={16} />}
      <span className="toast-msg">{item.message}</span>
      {item.action && (
        <button type="button" className="toast-action" onClick={() => { item.action!.run(); onDone(); }}>{item.action.label}</button>
      )}
      <button type="button" className="toast-close" aria-label="Dismiss" onClick={onDone}><Icon name="x" size={14} /></button>
    </div>
  );
}
