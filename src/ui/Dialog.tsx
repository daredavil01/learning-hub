// Modal dialog and sheet on the native <dialog> (showModal): the page behind is inert, focus stays inside,
// Esc closes, and focus returns to whatever was focused before it opened.
//
// <Dialog open={open} onClose={() => setOpen(false)} title="Settings">…</Dialog>
// <Dialog … size="sm" | "md" | "lg" | "full" description="One line under the title" footer={<Button …/>}>
// <Sheet  open onClose title="Settings" side="right" | "bottom">…</Sheet>      panel from the edge
//
// Props: title (required: it labels the dialog; `hideTitle` keeps it for screen readers only),
// dismissible (default true: Esc, backdrop click and the close button), initialFocus (CSS selector;
// default: the first [autofocus], else the first field, else the dialog itself).
// Render it conditionally or keep it mounted with open={false}: both work.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon.tsx';

type Props = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  hideTitle?: boolean;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'full';
  dismissible?: boolean;
  initialFocus?: string;
  className?: string;
};

const FOCUSABLE = 'input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function useModal(open: boolean, onClose: () => void, dismissible: boolean, initialFocus?: string) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const d = ref.current;
    if (!d || !open) return;
    const before = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal();
    const target =
      (initialFocus && d.querySelector<HTMLElement>(initialFocus)) ||
      d.querySelector<HTMLElement>('[autofocus]') ||
      d.querySelector<HTMLElement>('.dlg-body input, .dlg-body textarea, .dlg-body select') ||
      d;
    target.focus();
    const onCancel = (e: Event) => {
      e.preventDefault();
      if (dismissible) close.current();
    };
    d.addEventListener('cancel', onCancel);
    return () => {
      d.removeEventListener('cancel', onCancel);
      if (d.open) d.close();
      if (before && document.contains(before)) before.focus();
    };
  }, [open, dismissible, initialFocus]);
  const onClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (dismissible && e.target === e.currentTarget) close.current(); // the backdrop area
  };
  return { ref, onClick };
}

function Frame({ kind, open, onClose, title, hideTitle, description, children, footer, size = 'md', dismissible = true, initialFocus, className = '' }: Props & { kind: string }) {
  const { ref, onClick } = useModal(open, onClose, dismissible, initialFocus);
  const id = useId();
  if (!open) return null;
  return (
    <dialog ref={ref} className={`${kind} ${kind}-${size} ${className}`} aria-labelledby={`${id}-t`} aria-describedby={description ? `${id}-d` : undefined} onClick={onClick} tabIndex={-1}>
      <div className="dlg-panel">
        <header className={`dlg-head ${hideTitle ? 'dlg-head-bare' : ''}`}>
          <h2 id={`${id}-t`} className={hideTitle ? 'visually-hidden' : 'dlg-title'}>{title}</h2>
          {dismissible && (
            <button type="button" className="btn btn-ghost btn-icon btn-sm dlg-close" aria-label="Close" onClick={onClose}>
              <Icon name="x" size={18} />
            </button>
          )}
        </header>
        {description && <p id={`${id}-d`} className="dlg-desc">{description}</p>}
        <div className="dlg-body">{children}</div>
        {footer && <footer className="dlg-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

export function Dialog(props: Props) {
  return <Frame kind="dlg" {...props} />;
}

export function Sheet({ side = 'right', ...props }: Props & { side?: 'right' | 'bottom' }) {
  return <Frame kind="sheet" initialFocus=".dlg-close" {...props} className={`sheet-${side} ${props.className ?? ''}`} />;
}

export const focusableIn = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
