// App shell: skip link, header (workspace or public), main, footer, mobile top + bottom bars,
// and every global overlay (sign-in, settings, palette, capture, shortcuts, import, onboarding, celebrations).
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/store.ts';
import { sectionOf, type Route, type Section } from '../lib/router.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { LogoMark } from '../ui/LogoMark.tsx';
import { Keys, mod } from '../ui/Kbd.tsx';
import { useHub, type Theme } from './hub.tsx';
import { Link, useRouter } from './router.tsx';
import { Screen, Celebrate, Onboarding } from './routes.tsx';
import { useGlobalShortcuts } from './shortcuts.ts';
import { GateDialog, ImportDialog, ResetPasswordDialog, SignInDialog } from './auth/AuthDialogs.tsx';
import { SettingsSheet } from './settings/SettingsSheet.tsx';
import { HelpSheet } from './settings/HelpSheet.tsx';
import { Palette } from './palette/Palette.tsx';
import { Capture } from './capture/Capture.tsx';

const DESTS: { to: Route; label: string; icon: IconName; section: Section }[] = [
  { to: { name: 'today' }, label: 'Today', icon: 'today', section: 'today' },
  { to: { name: 'plan' }, label: 'Plan', icon: 'plan', section: 'plan' },
  { to: { name: 'practice' }, label: 'Practice', icon: 'practice', section: 'practice' },
  { to: { name: 'progress' }, label: 'Progress', icon: 'progress', section: 'progress' },
];

export function Shell() {
  const hub = useHub();
  const { data, mode, overlay, actions } = hub;
  const { route } = useRouter();
  const section = sectionOf(route);
  const workspace = mode !== 'public';
  useGlobalShortcuts();

  return (
    <div className={`app ${workspace ? 'is-workspace' : 'is-public'}`}>
      <a className="skip-link" href="#main">Skip to main content</a>
      <header className="hdr">
        <div className="hdr-in wrap">
          <Link to={workspace ? { name: 'today' } : { name: 'landing' }} className="brand" aria-label={`${data.meta.name} home`}>
            <LogoMark size={30} />
            <span className="brand-name">{data.meta.name}</span>
          </Link>
          {workspace ? (
            <nav className="hdr-nav" aria-label="Main">
              {DESTS.map((d) => (
                <Link key={d.label} to={d.to} className="hdr-link" aria-current={section === d.section ? 'page' : undefined}>
                  <Icon name={d.icon} size={18} />{d.label}
                </Link>
              ))}
            </nav>
          ) : (
            <nav className="hdr-nav hdr-nav-public" aria-label="Main">
              <Link to={{ name: 'plan' }} className="hdr-link" aria-current={section === 'plan' ? 'page' : undefined}>Plan</Link>
              <Link to={{ name: 'about' }} className="hdr-link" aria-current={route.name === 'about' ? 'page' : undefined}>About</Link>
              <Link to={{ name: 'fork' }} className="hdr-link hide-sm" aria-current={route.name === 'fork' ? 'page' : undefined}>Fork</Link>
            </nav>
          )}
          <div className="hdr-tools">
            <button type="button" className="search-btn" onClick={() => actions.open('palette')} aria-keyshortcuts="Meta+K Control+K">
              <Icon name="search" size={16} />
              <span className="search-btn-text">Search<span className="visually-hidden"> and commands</span></span>
              <span className="search-btn-keys hide-md" aria-hidden="true"><Keys keys={[mod(), 'K']} /></span>
            </button>
            {workspace ? (
              <>
                <button type="button" className="btn btn-secondary btn-sm hide-md" onClick={() => actions.openCapture()} aria-keyshortcuts="C">
                  <Icon name="plus" size={16} />Capture<kbd className="btn-kbd">C</kbd>
                </button>
                <AvatarMenu />
              </>
            ) : (
              <>
                <button type="button" className="btn btn-ghost btn-sm hide-sm" onClick={() => actions.open('signin')}>Sign in</button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => actions.startDemo({ onboarding: true })}>Try it free</button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="main wrap" tabIndex={-1}>
        <Screen route={route} />
      </main>

      <footer className="ftr">
        <div className="wrap ftr-in">
          <div className="ftr-brand">
            <LogoMark size={22} />
            <span><strong>{data.meta.name}</strong> · {data.meta.title}</span>
          </div>
          <nav className="ftr-nav" aria-label="Footer">
            {DESTS.map((d) => <Link key={d.label} to={d.to}>{d.label}</Link>)}
            <Link to={{ name: 'about' }}>About</Link>
            <Link to={{ name: 'fork' }}>Make it yours</Link>
            <a href={data.meta.repo} target="_blank" rel="noopener">GitHub<span className="visually-hidden"> (opens in a new tab)</span></a>
          </nav>
          <p className="ftr-legal">Code MIT · Notes CC BY 4.0 · Resources link to their authors.</p>
        </div>
      </footer>

      {workspace && (
        <nav className="bottombar" aria-label="Main (mobile)">
          {DESTS.slice(0, 2).map((d) => <BottomLink key={d.label} {...d} current={section === d.section} />)}
          <button type="button" className="bottombar-capture" onClick={() => actions.openCapture()} aria-label="Quick capture">
            <Icon name="plus" size={24} />
          </button>
          {DESTS.slice(2).map((d) => <BottomLink key={d.label} {...d} current={section === d.section} />)}
        </nav>
      )}

      {overlay === 'signin' && <SignInDialog />}
      {overlay === 'reset' && <ResetPasswordDialog />}
      {overlay === 'gate' && <GateDialog />}
      {overlay === 'import' && <ImportDialog />}
      {overlay === 'settings' && <SettingsSheet />}
      {overlay === 'help' && <HelpSheet />}
      {overlay === 'palette' && <Palette />}
      {overlay === 'capture' && <Capture />}
      {overlay === 'onboarding' && <Onboarding onDone={() => actions.close()} />}
      <Celebrate />
    </div>
  );
}

function BottomLink({ to, label, icon, current }: { to: Route; label: string; icon: IconName; current: boolean }) {
  return (
    <Link to={to} className="bottombar-link" aria-current={current ? 'page' : undefined}>
      <Icon name={icon} size={22} />
      <span>{label}</span>
    </Link>
  );
}

const THEMES: [Theme, string, IconName][] = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'monitor']];

/** Avatar button + menu: identity, theme, settings, shortcuts, public site, account. */
function AvatarMenu() {
  const { mode, user, settings, theme, actions } = useHub();
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const name = settings.displayName || (mode === 'demo' ? 'Demo learner' : user?.email ?? '');
  const initials = mode === 'demo' && !settings.displayName ? 'D' : (name.match(/\b\w/g) ?? ['?']).slice(0, 2).join('').toUpperCase();

  useEffect(() => {
    if (!open) return;
    const first = menu.current?.querySelector<HTMLElement>('[role="menuitem"], [role="menuitemradio"]');
    first?.focus();
    const onDown = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener('mousedown', onDown);
    return () => removeEventListener('mousedown', onDown);
  }, [open]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btn.current?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    const els = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); els[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); els[els.length - 1]?.focus(); }
    else if (e.key === 'Tab') close(false);
  };
  const item = (label: string, icon: IconName, run: () => void) => (
    <button type="button" role="menuitem" className="menu-item" tabIndex={-1} onClick={() => { close(false); run(); }}>
      <Icon name={icon} size={16} />{label}
    </button>
  );

  return (
    <div className="avatar-wrap">
      <button ref={btn} type="button" className="avatar" aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu: ${name}`} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">{initials}</span>
        {mode === 'demo' && <span className="avatar-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div ref={menu} className="menu" role="menu" aria-label="Account" onKeyDown={onKey}>
          <div className="menu-id">
            <strong>{name}</strong>
            <span className="hint">{mode === 'demo' ? 'Demo · saved in this browser' : 'Signed in · synced'}</span>
          </div>
          <div className="menu-sep" role="separator" />
          <div className="menu-label" id="menu-theme">Theme</div>
          <div className="menu-themes" role="group" aria-labelledby="menu-theme">
            {THEMES.map(([t, label, icon]) => (
              <button key={t} type="button" role="menuitemradio" aria-checked={theme === t} tabIndex={-1} className="menu-theme" onClick={() => actions.setTheme(t)}>
                <Icon name={icon} size={16} />{label}
              </button>
            ))}
          </div>
          <div className="menu-sep" role="separator" />
          {item('Settings', 'settings', () => actions.open('settings'))}
          {item('Keyboard shortcuts', 'keyboard', () => actions.open('help'))}
          {item('View the public site', 'eye', () => navigate('/?public'))}
          <div className="menu-sep" role="separator" />
          {mode === 'demo' && supabase && item('Save to an account', 'user', () => actions.open('signin'))}
          {item(mode === 'demo' ? 'Leave the demo' : 'Sign out', 'log-out', () => actions.signOut())}
        </div>
      )}
    </div>
  );
}
