// Client router: one React island, real URLs. Pure parse/format lives in src/lib/router.ts.
//
// const { route, navigate, search, setSearch } = useRouter();
// navigate({ name: 'week', week: 'w3' });           pushState, scroll to top, title, focus the page h1
// navigate('/about#creator');                       … or scroll to and focus the #fragment's element
// navigate('/plan/library?week=w3', { replace: true });
// <Link to={{ name: 'today', day: 17 }}>Day 17</Link>   real <a href>; plain clicks stay in the island
// <SubNav label="Plan" items={[{ to: { name: 'plan' }, label: 'Path' }, …]} />   sub-destination tabs
//
// Back/forward restore the scroll position. v0 hash URLs (#/journal) are redirected on load.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { format, parse, redirectFromHash, sameRoute, titleFor, type Route, type TitleLookup } from '../lib/router.ts';

export type To = Route | string;
export type NavigateOptions = { replace?: boolean; scroll?: boolean };
type Router = {
  route: Route;
  /** Query string of the current URL (filters, `?public`). */
  search: URLSearchParams;
  navigate: (to: To, opts?: NavigateOptions) => void;
  /** Update the query string in place (replaceState), e.g. library filters. Empty values are removed. */
  setSearch: (params: Record<string, string | null | undefined>) => void;
  href: (to: To) => string;
};

const Ctx = createContext<Router | null>(null);
export function useRouter(): Router {
  const r = useContext(Ctx);
  if (!r) throw new Error('useRouter outside <RouterProvider>');
  return r;
}

const toHref = (to: To) => (typeof to === 'string' ? to : format(to));
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function RouterProvider({ initial, titles, children }: { initial: Route; titles: TitleLookup; children: ReactNode }) {
  const [route, setRoute] = useState<Route>(initial);
  const [search, setSearchState] = useState(() => new URLSearchParams());
  const pendingFocus = useRef(false);
  const pendingScroll = useRef<number | null>(null);
  const pendingHash = useRef('');
  const titlesRef = useRef(titles);
  titlesRef.current = titles;

  // On load: redirect v0 hash URLs, then sync with the real location (the page was rendered for `initial`).
  useIsoLayoutEffect(() => {
    history.scrollRestoration = 'manual';
    const legacy = redirectFromHash(location.hash);
    if (legacy) history.replaceState({ scroll: 0 }, '', legacy);
    const r = parse(location.pathname);
    if (!sameRoute(r, route) && !(route.name === 'notFound')) setRoute(r);
    else if (legacy) setRoute(r);
    setSearchState(new URLSearchParams(location.search));
    const onPop = (e: PopStateEvent) => {
      setRoute(parse(location.pathname));
      setSearchState(new URLSearchParams(location.search));
      pendingScroll.current = typeof e.state?.scroll === 'number' ? e.state.scroll : 0;
      pendingFocus.current = true;
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: To, opts: NavigateOptions = {}) => {
    const url = new URL(toHref(to), location.origin);
    if (url.origin !== location.origin) { location.href = url.href; return; }
    const next = parse(url.pathname);
    const same = url.pathname + url.search === location.pathname + location.search;
    // Remember where we were, so Back restores it.
    history.replaceState({ ...(history.state ?? {}), scroll: scrollY }, '');
    if (opts.replace || same) history.replaceState({ scroll: 0 }, '', url.pathname + url.search + url.hash);
    else history.pushState({ scroll: 0 }, '', url.pathname + url.search + url.hash);
    setRoute(next);
    setSearchState(new URLSearchParams(url.search));
    pendingScroll.current = opts.scroll === false ? null : 0;
    pendingHash.current = opts.scroll === false ? '' : url.hash;
    pendingFocus.current = !same || !opts.replace;
  }, []);

  const setSearch = useCallback((params: Record<string, string | null | undefined>) => {
    const sp = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(params)) (v ? sp.set(k, v) : sp.delete(k));
    const qs = sp.toString();
    history.replaceState(history.state, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
    setSearchState(sp);
  }, []);

  // After a navigation renders: title, scroll, focus on the page's h1 (or on the #fragment's target).
  useEffect(() => {
    document.title = titleFor(route, titlesRef.current);
    const hash = pendingHash.current;
    pendingHash.current = '';
    const target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target) {
      pendingScroll.current = null;
      pendingFocus.current = false;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      requestAnimationFrame(() => {
        target.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
        target.focus({ preventScroll: true });
      });
    }
    if (pendingScroll.current !== null) {
      const y = pendingScroll.current;
      pendingScroll.current = null;
      requestAnimationFrame(() => scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }));
    }
    if (pendingFocus.current) {
      pendingFocus.current = false;
      const h1 = document.querySelector<HTMLElement>('main h1');
      if (h1) {
        if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
        h1.focus({ preventScroll: true });
      }
    }
  }, [route]);

  const value = useMemo<Router>(() => ({ route, search, navigate, setSearch, href: toHref }), [route, search, navigate, setSearch]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: To; replace?: boolean; children?: ReactNode };

/** In-app link: a real <a href> (works without JS, opens in new tabs), client-side on plain clicks. */
export function Link({ to, replace, onClick, children, ...rest }: LinkProps) {
  const { navigate } = useRouter();
  const href = toHref(to);
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target === '_blank') return;
        e.preventDefault();
        navigate(to, { replace });
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

/** Sub-destination navigation (Plan: Path · Projects · Library · Concepts). Marks the current one. */
export function SubNav({ label, items }: { label: string; items: { to: Route; label: string; match?: Route['name'][] }[] }) {
  const { route } = useRouter();
  return (
    <nav className="subnav" aria-label={label}>
      {items.map((it) => {
        const on = sameRoute(it.to, route) || (it.match ?? []).includes(route.name);
        return (
          <Link key={format(it.to)} to={it.to} className="subnav-item" aria-current={on ? 'page' : undefined}>{it.label}</Link>
        );
      })}
    </nav>
  );
}
