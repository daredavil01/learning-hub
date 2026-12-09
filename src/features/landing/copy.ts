// PENDING roadmap.yaml copy (requested in docs/redesign/requests/landing.md as `copy.landing` and
// `copy.onboarding`). These strings describe the product, not the plan, but the spec wants screen copy
// in roadmap.yaml so a fork can rewrite it. Until the schema has those keys, they live here, and every
// plan fact inside them ({days}, {hours}, {budget}, {weeks}, {projects}) is filled from roadmap.yaml.
// When the keys land, swap `LANDING` for `data.copy.landing` (same shape) and delete this file.

export const LANDING = {
  hero_title: 'From developer to AI architect in {days} days.',
  hero_hint: 'No account needed. Progress saves in this browser until you sign in.',
  grid_hint: 'Hover or tab through the days to see what each one holds.',
  tracks_title: 'Three tracks, every week',
  tracks_lede: 'Every day mixes the same three kinds of work, so nothing falls off the plan by week six.',
  path_title: 'The {weeks}-week path',
  path_lede: 'One theme a week, a checkpoint at the end of each, and a real project shipping alongside.',
  day_title: 'How a day feels',
  day_lede: 'Open the hub and the next block is already waiting. Tick it, or run it in focus mode and the hours log themselves.',
  day_note: 'A sample day. Ticks here are not saved.',
  practice_title: 'Practice that sticks',
  practice_lede: 'Reading is not remembering. The hub turns every week into things you can drill, see and keep.',
  features: {
    review: { title: 'Spaced review', body: 'Design questions, concepts and your own stories come back just before you would forget them.' },
    quiz: { title: 'Weekly self-checks', body: 'A short quiz closes each week. Anything you miss becomes a review card.' },
    map: { title: 'Concept map', body: 'See how this week connects to the last one, from tokens to gateways.' },
    streak: { title: 'Streaks and milestones', body: 'Rest days and freezes keep a streak alive. Milestones mark the real wins.' },
  },
  ship_title: "What you'll ship",
  fork_title: 'Fork it in 5 minutes',
  fork_lede: 'The whole plan is one YAML file. Change the weeks, resources and projects, push, and you have your own hub.',
  creator_title: 'Who made this',
  closing_title: 'Day 1 can be today.',
  closing_body: '{hours} hours over {days} days, at most ${budget} a month. Start in the browser; save to an account when you want it on your phone.',
} as const;

export const ONBOARDING = {
  title: 'Set up your plan',
  skip: 'Skip, start today',
  start_q: 'When do you start?',
  start_hint: 'Day 1 of {days}. You can change it any time in Settings.',
  start_today: 'Today',
  start_monday: 'Next Monday',
  start_monday_note: 'Weeks line up Monday to Sunday',
  start_pick: 'Pick a date',
  hours_q: 'How much time do you have?',
  hours_hint: 'This only sets expectations. Every block stays in the plan.',
  hours_weekdays: 'Weekdays',
  hours_weekends: 'Weekends',
  // ratio = your weekly hours / the plan's weekly hours
  fit_more: 'More than the plan needs. Spend the extra on build depth or another mock.',
  fit_match: 'Matches the plan. Every block fits.',
  fit_tight: 'A little tight. Keep the Must resources and the build block; let Recommended ones go.',
  fit_short: 'Tight. Protect the build block, treat the rest as optional, or start later to free up time.',
  race_q: 'Anything fixed in your calendar?',
  race_hint: 'The plan keeps days {from}–{to} for the {event}.',
  race_keep: 'Keep the race days',
  race_keep_note: 'Rest on {dates}',
  race_skip: "I don't have a race",
  race_skip_note: 'Use those days for the plan',
  finish: 'Start Day 1',
  done_toast: 'Day 1 is {date}. Good luck.',
} as const;

/** Fill {key} placeholders. Unknown keys stay as they are. */
export const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
