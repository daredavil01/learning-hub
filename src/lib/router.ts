// Pure routing: URL path ⇄ Route, v0 hash redirects, page titles and nav sections. No DOM access, so it
// runs in Astro (build), the React island and `node --test`. Every route has a real Astro page in src/pages.

export type Route =
  | { name: 'landing' }
  | { name: 'today'; day?: number }
  | { name: 'plan' }
  | { name: 'week'; week: string }
  | { name: 'projects' }
  | { name: 'project'; id: string }
  | { name: 'library' }
  | { name: 'concepts' }
  | { name: 'practice' }
  | { name: 'review' }
  | { name: 'quiz'; week: string }
  | { name: 'stories' }
  | { name: 'dsa' }
  | { name: 'mocks' }
  | { name: 'progress' }
  | { name: 'log' }
  | { name: 'retro'; week: string }
  | { name: 'budget' }
  | { name: 'about' }
  | { name: 'fork' }
  | { name: 'notFound'; path: string };

export type RouteName = Route['name'];
export type Section = 'landing' | 'today' | 'plan' | 'practice' | 'progress' | 'about' | null;

const STATIC: Record<string, Route> = {
  '/': { name: 'landing' },
  '/today': { name: 'today' },
  '/plan': { name: 'plan' },
  '/plan/projects': { name: 'projects' },
  '/plan/library': { name: 'library' },
  '/plan/concepts': { name: 'concepts' },
  '/practice': { name: 'practice' },
  '/practice/review': { name: 'review' },
  '/practice/stories': { name: 'stories' },
  '/practice/dsa': { name: 'dsa' },
  '/practice/mocks': { name: 'mocks' },
  '/progress': { name: 'progress' },
  '/progress/log': { name: 'log' },
  '/progress/budget': { name: 'budget' },
  '/about': { name: 'about' },
  '/fork': { name: 'fork' },
};

const ID = '([a-z0-9-]+)';
const DYNAMIC: [RegExp, (m: RegExpMatchArray) => Route][] = [
  [/^\/today\/d(\d{1,3})$/, (m) => ({ name: 'today', day: Number(m[1]) })],
  [new RegExp(`^/plan/projects/${ID}$`), (m) => ({ name: 'project', id: m[1] })],
  [new RegExp(`^/plan/${ID}$`), (m) => ({ name: 'week', week: m[1] })],
  [new RegExp(`^/practice/quiz/${ID}$`), (m) => ({ name: 'quiz', week: m[1] })],
  [new RegExp(`^/progress/review/${ID}$`), (m) => ({ name: 'retro', week: m[1] })],
];

/** Normalise a pathname: no trailing slash (except "/"), no `.html`, no `/index`. */
export function normalisePath(path: string): string {
  let p = (path.split(/[?#]/)[0] || '/').replace(/\/{2,}/g, '/');
  p = p.replace(/\.html$/, '').replace(/\/index$/, '/');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p || '/';
}

export function parse(path: string): Route {
  const p = normalisePath(path);
  const hit = STATIC[p];
  if (hit) return { ...hit };
  for (const [re, make] of DYNAMIC) {
    const m = p.match(re);
    if (m) return make(m);
  }
  return { name: 'notFound', path: p };
}

export function format(r: Route): string {
  switch (r.name) {
    case 'landing': return '/';
    case 'today': return r.day ? `/today/d${r.day}` : '/today';
    case 'plan': return '/plan';
    case 'week': return `/plan/${r.week}`;
    case 'projects': return '/plan/projects';
    case 'project': return `/plan/projects/${r.id}`;
    case 'library': return '/plan/library';
    case 'concepts': return '/plan/concepts';
    case 'practice': return '/practice';
    case 'review': return '/practice/review';
    case 'quiz': return `/practice/quiz/${r.week}`;
    case 'stories': return '/practice/stories';
    case 'dsa': return '/practice/dsa';
    case 'mocks': return '/practice/mocks';
    case 'progress': return '/progress';
    case 'log': return '/progress/log';
    case 'retro': return `/progress/review/${r.week}`;
    case 'budget': return '/progress/budget';
    case 'about': return '/about';
    case 'fork': return '/fork';
    case 'notFound': return r.path;
  }
}

export const sameRoute = (a: Route, b: Route) => format(a) === format(b);

/** Which main destination a route belongs to (for aria-current in the header and bottom bar). */
export function sectionOf(r: Route): Section {
  switch (r.name) {
    case 'landing': return 'landing';
    case 'today': return 'today';
    case 'plan': case 'week': case 'projects': case 'project': case 'library': case 'concepts': return 'plan';
    case 'practice': case 'review': case 'quiz': case 'stories': case 'dsa': case 'mocks': return 'practice';
    case 'progress': case 'log': case 'retro': case 'budget': return 'progress';
    case 'about': case 'fork': return 'about';
    default: return null;
  }
}

/** v0 hash routes (`#/journal`) → v1 paths. Returns null when the hash is not a v0 route. */
const V0: Record<string, string> = {
  today: '/today',
  dashboard: '/progress',
  plan: '/plan',
  checkpoints: '/plan',
  resources: '/plan/library',
  projects: '/plan/projects',
  journal: '/progress/log',
  budget: '/progress/budget',
  interview: '/practice',
  stars: '/practice/stories',
  ecosystem: '/plan/library?view=changes',
  ask: '/today',
  about: '/about',
  creator: '/about#creator',
};
export function redirectFromHash(hash: string): string | null {
  const m = hash.match(/^#\/([a-z]+)\/?$/); // v0 always used "#/page"; plain anchors are not routes
  return m ? V0[m[1]] ?? null : null;
}

export type TitleLookup = { appName: string; week?: (id: string) => string | undefined; project?: (id: string) => string | undefined };

/** Short page name, used for <title> ("Week 3 · Learning Hub") and the palette. */
export function pageName(r: Route, L: Omit<TitleLookup, 'appName'> = {}): string {
  switch (r.name) {
    case 'landing': return '';
    case 'today': return r.day ? `Day ${r.day}` : 'Today';
    case 'plan': return 'Plan';
    case 'week': return L.week?.(r.week) ?? 'Week';
    case 'projects': return 'Projects';
    case 'project': return L.project?.(r.id) ?? 'Project';
    case 'library': return 'Library';
    case 'concepts': return 'Concepts';
    case 'practice': return 'Practice';
    case 'review': return 'Review';
    case 'quiz': return `Self-check · ${L.week?.(r.week) ?? r.week}`;
    case 'stories': return 'STAR stories';
    case 'dsa': return 'DSA';
    case 'mocks': return 'Mocks';
    case 'progress': return 'Progress';
    case 'log': return 'Log';
    case 'retro': return `Weekly review · ${L.week?.(r.week) ?? r.week}`;
    case 'budget': return 'Budget';
    case 'about': return 'About';
    case 'fork': return 'Make it yours';
    case 'notFound': return 'Page not found';
  }
}

export function titleFor(r: Route, L: TitleLookup): string {
  const name = pageName(r, L);
  return name ? `${name} · ${L.appName}` : L.appName;
}
