# Changelog

All notable changes to this project. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### v1 redesign: foundation

- Real URLs: one pre-rendered Astro page per route (`/today`, `/today/d17`, `/plan`, `/plan/w3`, `/plan/projects/core-1`, `/plan/library`, `/plan/concepts`, `/practice/*`, `/progress/*`, `/about`, `/fork`, 404). Old `#/…` links redirect.
- New visual identity "Signal Grid": `tokens.css`, Bricolage Grotesque / Geist / Geist Mono via Fontsource (no Google Fonts), new logo and favicon, light/dark/system theme without a flash.
- App shell: workspace and public headers, mobile bottom bar with a capture button, avatar menu, settings sheet (start date, race days, display name, celebrations, shortcuts, theme), keyboard shortcut sheet.
- Command palette (⌘K / Ctrl K / `/`) and quick capture (`C`): `45m build`, `$2.40 openai`, `stuck: …`, notes.
- "Track this?" for visitors: the action they tried runs after they pick the demo or sign in. Demo progress can be copied into an account on sign-in.
- Shared UI primitives in `src/ui` (including the 60-day `DayGrid`) and a `useHub()` context replacing the `hub` prop.
- Content: week guides, weekly self-checks, glossary, concept map, rubrics, review prompts, milestones and 28 new interview questions in `roadmap.yaml`; daily block templates (`blocks`) and screen copy (`copy`) moved out of code.
- New progress kinds `card, quiz, retro, milestone, plan, rubric, project` (migration `0002_v1_kinds.sql`); toggles now store `{ at }`.
- Tested pure modules: router, capture, store readers, spaced repetition, activity/streaks, quizzes, fuzzy search, concept map, milestones, share card, catch-up.

### v1 redesign: features

- Landing `/`: Signal Grid hero with an animated, interactive 60-day grid (cells light up in sequence, hover/focus/arrow keys show what each day holds; reduced motion = static), three tracks with hour split, the week-by-week path, a tickable sample day (Now/Later), live practice previews (flip card, quiz, concept-map slice, streak + milestones), projects, fork pitch, creator card, closing CTA and a mobile sticky "Try it free" bar.
- Onboarding: 3 steps (start date with live end/race preview, hours per day with fit meter, race or no race), skippable in one click (Skip / Esc / ✕ = start today), animated progress, step announcements.
- `/about` rebuilt (shape, tracks, daily rhythm bars from `blocks`, where progress is saved per mode, licences, `#creator`); `/fork` is a 5-step forker guide with copyable code blocks and a live summary of roadmap.yaml (`#supabase` covers PGRST205).
- Today: day header with pace, checkpoint and streak chips and a week strip; Now block + Later blocks; focus mode (timer, +5 min, Done ticks the block and logs its minutes); build drawer; day capture; quick +15m/+30m/+1h logging with undo; carried-over blocks and a catch-up sheet (shift the start date, plan a catch-up day, or skip ahead, all undoable); rest, race, before-start and plan-complete screens ("Start a new run"); a labelled sample day for visitors.
- Plan › Path: the 60 days as a vertical path of week stations with checkpoint flags (done · due · in N days · needs attention, tickable), per-week progress ring, track mix, day tiles to Today, the 60-day grid overview and hours by track. Race and final days included; the current week is marked only in a workspace.
- Plan › Week (`/plan/w3`): why, objectives, outcome, day tiles, the three tracks, build steps with ticks and references, the week's resources by priority, 2026 changes for the week, checkpoint, project with deliverables, quiz and weekly review entry, terms of the week, previous/next.
- Plan › Projects and project pages: progress per project, inline-editable repo / demo / result (`project:{id}.{field}`), build steps from every week of the project, deliverables, rubric self-assessment (`rubric:{projectId}.{criterionId}` → `{ at, level }`), README checklist with Copy as Markdown (includes your links), background collapsed.
- Plan › Library: search and week / type / priority / status filters in the URL, list or cards (no tables on phones), done and reading toggles, 2026 changes timeline with kind filter and week links, costs.
- Plan › Concepts: SVG concept map by week with prerequisite highlighting, keyboard navigation and a detail panel; glossary by week or A–Z, which is the small-screen view.
- Practice: overview, FSRS review session (keyboard-first, undo, session summary, public sample card), weekly self-checks with retry/missed cards, inline STAR editor, DSA counters, mock checklist with scorecards, palette actions.
- Progress › Overview: status sentence, 60-day heatmap (activity + blocks), streak with rest tokens, this week vs last (same number of days), hours by track against the plan with an on-pace mark, hours per week (stacked columns, table view), milestones (earned / up next with progress), checkpoints, core projects, totals; labelled sample data in public mode. "Run 2" label after a new run.
- Share card: Signal Grid SVG (`src/lib/share.ts`) → PNG at 2×, with the Fontsource woff2 files inlined so the PNG uses the real fonts; light/dark, optional display name; download, copy image, native share on phones. Opened from Overview, milestone dialogs and the palette (`/progress?share=1`).
- Milestones: roadmap `milestones` checks are evaluated and merged with the generic ladder without duplicates; each is recorded once (silent backfill on the first run), one dialog + up to 3 toasts, confetti per `settings.celebrate` and reduced motion.
- Progress › Log: every day so far (open and edit any past day), weekly reviews between weeks, filters (captures / stuck / reviews) and search, hours entries with remove + Undo and a manual add form.
- Progress › Weekly review: 4 steps (look back, reflect with `reviews.weekly`, rubric self-rating, next week focus) → `retro:{weekId}`; ticks the weekend review block.
- Progress › Budget: month spend vs cap (warn at 80 %), by provider, validated add form, entries grouped by month with remove + Undo, cost table, risks.
- Palette: weeks, projects, every resource (open or mark done), glossary terms, concept map, library views, review and focus actions.

### v1 redesign: integration and QA

- All screen copy is in `copy` in `roadmap.yaml` (landing, onboarding, About/Fork, Today's special states, Practice intros, the mock scorecard), validated by Zod; no feature-local copy files remain.
- `questions[].week` (each review card unlocks in the week its topic is taught) and `ecosystem[].weeks` (2026 changes on their week pages), with referential checks.
- Hub: `actions.removeMany`; `isDone` treats `{ reading: true }` as not done, so the library's "Reading" state is a `resource` row; toasts render in the top layer and inside open modal dialogs, so they are never under a backdrop; navigating to `/about#creator` scrolls to and focuses the target.
- A new demo or account without a saved start date starts today (it used to show the plan as complete); accounts that already have progress keep `meta.start_date` until they change it. Public pages are unchanged.
- Settings: plan history (shifts and new runs, with undo of the one that set the current start) and "Time you have" (weekday / weekend hours from onboarding, against the plan's expectation).
- Today's review count is Practice's queue (due + today's new cards), so the two numbers match.
- Practice and Progress sub-navigation sits above the page header, like Plan.
- Track colours retuned so the three tracks pass the categorical palette validator in light and dark (`--c-learn` #007094 / #22add0, `--c-build` dark #dd8420, `--c-interview` dark #eb69a2); every contrast pair still passes.
- Accessibility: axe-core reports no violations on any route in light or dark, public or workspace (accessible names include visible text, valid definition lists, contrast).
- `npm test` also runs `src/features/**/*.test.ts`.

### Added

- Hub v0: all 12 screens from the Claude Design file (Today, Dashboard, Plan, Resources, Projects, Interview, Daily log, STAR stories, Checkpoints, Budget, Ecosystem, Ask my learnings), plus focus timer, dark mode and a mobile menu.
- `data/roadmap.yaml`: weeks, 55 resources, projects, checkpoints, 12 flashcards, DSA topics, mocks, costs and ecosystem changes, validated by Zod at build time.
- Per-user progress in Supabase with email + password sign-in (sign-up signs you in with no email confirmation; password reset by email). One `progress` table with row-level security, a 5,000-row cap per user, and an RLS check script.
- Demo mode that saves progress in `localStorage`; forks without Supabase get a working tracker.
- Settings: per-user start date, "Start today" reset, and a switch to skip the rest and race days.
- Migration `0001_progress.sql` applied to the `learning-hub` Supabase project with `supabase db push`; `rls_check.sql` passed against it.
- Clear error when the `progress` table is missing (PGRST205): tells you to run the migration.
- `npm test`: plan logic and roadmap validation with `node --test`.
- CI (test + build) and a weekly lychee link check that opens an issue on broken links.
- `README.md` (setup, fork, Supabase, deploy), `LICENSE`, `.env.example`, `CLAUDE.md`, `docs/plan.md`, `docs/lessons.md`.
- About screen (menu and footer): the plan, three tracks, daily rhythm, where progress is saved, how to fork. Content lives in `about` in `roadmap.yaml`.
- "Coming soon" notice on Ask my learnings; the demo chat stays until real answers ship.
- "Created by" screen: Sanket Tambare's bio and links (portfolio, projects, resume, Runfolio, Substack, GitHub, LinkedIn, now, contact). Content lives in `author` in `roadmap.yaml`; links taken from sankettambare.in and checked.
- Footer sitemap: every page, grouped into Plan, Learn and build, Interview, Explore and About.
- Build details for every week: tickable build steps, the core project with its deliverables, and build references. Shown under the build block on Today (Hide/Show) and for the selected week on Plan. Data: `project`, `build_steps`, `build_links` on each week in `roadmap.yaml`.
- Logo: a progress ring (the 60 days) around a hub joining the three tracks. `public/logo.svg` (mark + wordmark, text outlined to paths so it looks right without the fonts), `public/favicon.svg` (mark), and the same mark in the header (`LogoMark` in `ui.tsx`).
- Today links resources: the learn block's title opens its resource in a new tab, and a "Resources this week" panel lists the week's resources with links, done ticks and "Open in library".

### Fixed

- Cloudflare Pages build: `package-lock.json` regenerated with npm 10 so `npm ci` passes on Cloudflare (npm 10.9.2) and locally (npm 11).

### Changed

- Navigation: the header shows only Today, Dashboard, Plan and Resources. The "More" dropdown is gone; the menu button opens every page in the same five groups (a side panel on desktop, full screen on phones).
- App renamed to **Learning Hub** (header, browser tab, footer, README, docs). The name comes from `meta.name` in `roadmap.yaml`; the plan keeps its name, AI Architect 60-Day Plan.
- Stack: Astro + one React island instead of Astro Starlight. The design is an interactive app with no docs pages.
- Auth: email + password instead of GitHub OAuth.
