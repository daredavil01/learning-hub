// PENDING roadmap.yaml copy (requested in docs/redesign/requests/landing.md as `copy.about`).
// About/Fork text that explains the app itself rather than the plan. Plan facts are filled in from
// roadmap.yaml ({name}, {days}). Swap for `data.copy.about` once the schema has it, then delete this file.

export const ABOUT = {
  shape_title: 'The shape of it',
  tracks_title: 'Three tracks, every week',
  rhythm_title: 'The daily rhythm',
  rhythm_lede: 'Blocks are sized from the plan, so the same rhythm holds every week.',
  saved_title: 'Where your progress is saved',
  saved_lede: 'The plan is public. Your ticks, hours, notes and stories are yours, stored as one row per item.',
  modes: {
    public: { title: 'Browsing', body: 'You can read every page of the plan. Nothing is saved, and nothing asks you to sign in until you tick something.' },
    demo: { title: 'Demo', body: 'Progress saves in this browser only (localStorage). No account, no email. Clearing site data clears it.' },
    user: { title: 'Account', body: 'Email + password sign-in. Progress syncs through Supabase with row-level security, so only you can read your rows. Demo progress can be copied in when you sign up.' },
  },
  planned: 'Planned: "Ask my learnings", a search-and-answer box over your own notes. It is not built yet, so it is not shown anywhere.',
  licence_title: 'Licences and credits',
  licences: [
    { label: 'Code', value: 'MIT', url: 'https://opensource.org/license/mit' },
    { label: 'Notes and plan content', value: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  ],
  credits: 'Resources link to their authors. Repositories with a non-commercial licence are linked, never copied. Built with Astro, React and Supabase; type in Bricolage Grotesque, Geist and Geist Mono (SIL OFL); icons after Lucide (ISC).',
  more_title: 'Keep going',
} as const;

export const FORK = {
  lede: 'Everything the hub shows comes from one YAML file. Fork the repository, rewrite the plan, and deploy a static site. Sign-in is optional.',
  time: 'About 5 minutes to a running copy; the plan itself takes as long as you like.',
} as const;

export const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
