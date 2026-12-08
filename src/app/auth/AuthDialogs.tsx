// Account overlays: sign-in / sign-up / forgot (Supabase email + password, PKCE), password reset,
// "Track this?" (public visitor tried to write), and the demo → account import offer.
import { useState, type FormEvent } from 'react';
import { supabase } from '../../lib/store.ts';
import { Button, Dialog } from '../../ui/index.ts';
import { importableRows, markImportAsked, useHub } from '../hub.tsx';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
const redirectTo = () => location.origin + location.pathname;

export function SignInDialog() {
  const { mode, actions } = useHub();
  const [view, setView] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const switchTo = (v: typeof view) => { setView(v); setMsg(''); setErr(''); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true); setErr(''); setMsg('');
    try {
      if (view === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        actions.close({ keepPending: true });
      } else if (view === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo() } });
        if (error) throw error;
        if (data.session) actions.close({ keepPending: true });
        else setMsg('Check your inbox to confirm your email, then sign in.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });
        if (error) throw error;
        setMsg('If an account exists for that email, a reset link is on its way. Open it in this browser.');
      }
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const titles = { signin: mode === 'demo' ? 'Save your progress to an account' : 'Sign in', signup: 'Create your account', forgot: 'Reset your password' };
  const submitLabel = { signin: 'Sign in', signup: 'Create account', forgot: 'Send reset link' };

  return (
    <Dialog open onClose={() => actions.close()} title={titles[view]} size="sm"
      description={supabase
        ? mode === 'demo' ? 'Sign in or create an account; you can copy what you did in the demo into it.' : 'Sync ticks, hours, notes and cards across your devices.'
        : 'This copy of the hub has no account backend. The demo saves progress in this browser.'}>
      {supabase && (
        <form className="stack-sm" onSubmit={submit} noValidate={false}>
          <div className="field">
            <label className="label" htmlFor="auth-email">Email</label>
            <input id="auth-email" className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {view !== 'forgot' && (
            <div className="field">
              <label className="label" htmlFor="auth-password">Password</label>
              <div className="input-with-btn">
                <input id="auth-password" className="input" type={show ? 'text' : 'password'} required minLength={view === 'signup' ? 8 : undefined}
                  autoComplete={view === 'signup' ? 'new-password' : 'current-password'} aria-describedby={view === 'signup' ? 'auth-pw-hint' : undefined}
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="btn btn-ghost btn-sm" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
              </div>
              {view === 'signup' && <span id="auth-pw-hint" className="hint">8 characters or more.</span>}
            </div>
          )}
          {err && <p role="alert" className="error-text">{err}</p>}
          {msg && <p role="status" className="hint">{msg}</p>}
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Please wait…' : submitLabel[view]}</Button>
          <div className="row-between">
            {view === 'signin' ? (
              <>
                <button type="button" className="link-btn" onClick={() => switchTo('signup')}>Create an account</button>
                <button type="button" className="link-btn" onClick={() => switchTo('forgot')}>Forgot password?</button>
              </>
            ) : (
              <button type="button" className="link-btn" onClick={() => switchTo('signin')}>Back to sign in</button>
            )}
          </div>
        </form>
      )}
      {mode === 'public' && (
        <div className="stack-sm" style={{ marginTop: supabase ? 16 : 0 }}>
          {supabase && <div className="divider-text"><span>or</span></div>}
          <Button variant={supabase ? 'secondary' : 'primary'} onClick={() => actions.startDemo({ onboarding: true })}>Try it free, no account</Button>
        </div>
      )}
    </Dialog>
  );
}

export function ResetPasswordDialog() {
  const { actions } = useHub();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true); setErr('');
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setErr(errorText(error));
    else setDone(true);
  };
  return (
    <Dialog open onClose={() => actions.close()} dismissible={done} title="Choose a new password" size="sm">
      {done ? (
        <div className="stack-sm">
          <p>Password updated. You're signed in.</p>
          <Button variant="primary" onClick={() => actions.close()}>Continue</Button>
        </div>
      ) : (
        <form className="stack-sm" onSubmit={submit}>
          <div className="field">
            <label className="label" htmlFor="reset-pw">New password</label>
            <input id="reset-pw" className="input" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <span className="hint">8 characters or more.</span>
          </div>
          {err && <p role="alert" className="error-text">{err}</p>}
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button>
        </form>
      )}
    </Dialog>
  );
}

/** "Track this?" A public visitor tried to save something; the action runs after they choose. */
export function GateDialog() {
  const { actions } = useHub();
  return (
    <Dialog open onClose={() => actions.close()} title="Track this?" size="sm"
      description="Try the hub with no account: progress saves in this browser, and you can move it to an account later.">
      <div className="stack-sm">
        <Button variant="primary" onClick={() => actions.startDemo({ onboarding: false })} autoFocus>Try it free, no account</Button>
        {supabase && <Button onClick={() => actions.open('signin')}>Sign in</Button>}
        <Button variant="ghost" onClick={() => actions.close()}>Keep browsing</Button>
      </div>
    </Dialog>
  );
}

/** Demo → account: copy rows saved in this browser that the account does not have yet. */
export function ImportDialog() {
  const { items, user, actions } = useHub();
  const rows = importableRows(items);
  const [busy, setBusy] = useState(false);
  const done = () => { if (user) markImportAsked(user.id); actions.close(); };
  const run = () => {
    setBusy(true);
    actions.setMany(rows);
    actions.toast(`Copied ${rows.length} item${rows.length === 1 ? '' : 's'} from this browser into your account.`, { tone: 'success' });
    done();
  };
  return (
    <Dialog open onClose={done} title="Bring your demo progress?" size="sm"
      description={`This browser has ${rows.length} saved item${rows.length === 1 ? '' : 's'} (ticks, notes, hours…) from the demo that your account does not have. Items already in your account are kept.`}>
      <div className="row">
        <Button variant="primary" onClick={run} disabled={busy || !rows.length}>Copy into my account</Button>
        <Button variant="ghost" onClick={done}>Not now</Button>
      </div>
    </Dialog>
  );
}
