# Plan: Learning Hub

## Context

This repository is Learning Hub, the public, forkable tracker for the AI Architect 60-day plan (`AI Architect 60-Day Plan — Consolidated.md`), served at learn.sankettambare.in. v0 (September 2026) implemented the Claude Design file `design-files/AI Architect Hub.dc.html`. v1 (December 2026) is a redesign: decisions in `docs/redesign/spec.md`, the code map in `docs/redesign/handoff.md`.

## Screens (v1)

Four destinations in the workspace header (Today, Plan, Practice, Progress), plus a landing page, About and Fork for visitors. Every URL is a pre-rendered page.

| Destination | URLs | What it does |
| --- | --- | --- |
| Landing | `/` | Hero with the live 60-day grid, tracks, the 8-week path, a sample day, practice previews, projects, fork pitch, creator. "Try it free" → 3-step onboarding. Workspace users go to Today. |
| Today | `/today`, `/today/d17` | Day header (pace, checkpoint, streak, week strip), Now block + Later blocks, focus mode, build drawer, capture, quick hours, carried-over blocks and catch-up (shift, catch-up day, skip ahead), rest / race / before-start / plan-complete screens. |
| Plan | `/plan`, `/plan/w3`, `/plan/projects`, `/plan/projects/core-1`, `/plan/library`, `/plan/concepts` | Path with checkpoints, week pages, projects with deliverables, rubrics and links, library (resources, 2026 changes, costs), concept map + glossary. |
| Practice | `/practice`, `/practice/review`, `/practice/quiz/w3`, `/practice/stories`, `/practice/dsa`, `/practice/mocks` | FSRS review deck (questions, concepts, stories, missed quiz items), weekly self-checks, STAR stories, DSA counters, mocks with scorecards. |
| Progress | `/progress`, `/progress/log`, `/progress/review/w3`, `/progress/budget` | Overview (status, heatmap, streak, hours, milestones, share card), log of every day, weekly review ritual, budget. |
| About | `/about`, `/fork` | The plan, tracks, rhythm, where progress is saved, licences, creator (`#creator`); the forker's guide (`#supabase`). |

Global: command palette (⌘K), quick capture (`C`), settings sheet (start date, plan history, race days, time per day, name, celebrations, shortcuts, theme, account), shortcut help (`?`), milestone celebrations, demo → account import.

## Decisions

- **Stack: Astro 7 + one React 19 island.** Starlight was dropped: the design has no docs pages. Add Starlight back when Markdown notes exist.
- **Curriculum data: `data/roadmap.yaml`**, parsed and validated with Zod at build time (`src/lib/roadmap.ts`). A bad entry fails the build. Weeks, resources, projects, checkpoints, flashcards, DSA topics, mocks, costs and ecosystem entries all live there so a fork edits one file.
- **Per-user data: Supabase** (new free project), **email + password** sign-in and password reset. No email confirmation: sign-up signs the user in immediately (Supabase "Confirm email" off). (GitHub OAuth was the first choice; it was dropped for email + password and can come back as a second provider.) One generic table, `progress(user_id, kind, item_id, value jsonb)`, with RLS `auth.uid() = user_id`. Each checkbox, note, story, spend entry or hours entry is its own row, so two devices do not overwrite each other's work. Hours and spend are append-only entries.
- **Demo mode:** "Continue as demo" stores the same rows in `localStorage`. A fork with no Supabase env vars still gets a working tracker.
- **Current day:** computed from the user's start date (default `2026-09-28` from `roadmap.yaml`; in v1, fresh workspaces start today). Settings dialog: change the start date, "Start today" to reset, and a switch to skip the race. With the race skipped, week 8 runs days 50–56 and there are no rest/race screens.
- **Theme and view preferences** (dark mode, table/cards) stay in `localStorage` per device.
- **Routing:** hash routes (`#/resources`) so the static build needs no server fallback.
- **Styling:** the Organic design system stylesheet (`src/styles/organic.css`) plus app classes in `src/styles/hub.css` that replace the design's inline styles. Layout switches use CSS media queries, not JS width checks.

### v1 redesign (8–9 Dec 2026)

Decisions for v1 are in `docs/redesign/spec.md` and supersede the v0 routing and styling decisions above: real URLs pre-rendered by Astro (one page per route, `build.format: 'file'`), React context (`useHub()`) instead of a `hub` prop, the "Signal Grid" identity with Fontsource fonts, 4 destinations (Today, Plan, Practice, Progress), a command palette and quick capture, and the new progress kinds in `0002_v1_kinds.sql`. The roadmap reaches the browser as one shared module (`virtual:roadmap`). Ask my learnings (fake chat) was removed until the real Worker exists.

Decisions made during integration:

- **All screen copy lives in `copy` in `roadmap.yaml`**, including landing, onboarding, About/Fork, Today's special states and Practice intros. Plan facts inside copy are `{placeholders}` filled by `src/lib/text.ts`.
- **Default start date:** a workspace with no saved `setting:start_date` and no progress starts today and pins that date with its first progress row. A workspace that already has progress but no saved date (v0 users, the owner) keeps `meta.start_date`. Public pages use `meta.start_date`.
- **Hours per day** (onboarding, Settings) only set expectations; blocks are not scaled. Settings shows them against `copy.weekly_hours`.
- **Library "Reading"** is a `resource:{id}` row `{ at, reading: true }` (not done for `isDone`), not a setting list.
- **Review cards unlock by week:** `questions[].week`; questions without one are open from day 1.
- **Track colours** pass both WCAG pairs (`check-contrast.mjs`) and the categorical palette validator (lightness band, chroma floor, CVD separation) in light and dark.
- **Sub-navigation** sits above the page header on every Plan, Practice and Progress page.

## Steps

1. Repo docs: `docs/plan.md`, `docs/changelog.md`, `docs/lessons.md`, `CLAUDE.md`. ✅
2. Scaffold Astro + React; remove Starlight. ✅
3. `data/roadmap.yaml` reshaped to the design's data, plus `src/lib/roadmap.ts` (Zod schema). ✅
4. `src/lib/plan.ts`: pure plan logic (phases with optional race, day dates, task blocks per day). `src/lib/plan.test.ts` runs with `node --test`. ✅
5. `src/lib/store.ts`: local and Supabase backends with the same `load / set / remove` shape. `supabase/migrations/0001_progress.sql` and `supabase/tests/rls_check.sql`. ✅ Migration applied to the `learning-hub` project with `supabase db push`; RLS check passed.
6. React app: `src/components/App.tsx` (shell, state, routing), `Dialogs.tsx`, one file per screen in `src/components/screens/`. ✅
7. CI (`.github/workflows/ci.yml`: test + build; `links.yml`: lychee on `data/roadmap.yaml` and docs, weekly issue on failure). `README.md` setup guide, `LICENSE`. ✅ Cloudflare project still to be connected.

## Future features

### Ask my learnings (real answers)

v0 ships the design's canned demo answers, labelled "Demo answers only". The real version:

- **Index:** Cloudflare AI Search over `data/roadmap.yaml`, the plan document and future Markdown notes. Free during open beta (20,000 queries/month, 4 MB per file on Workers Free).
- **Endpoint:** a small Cloudflare Worker (`/api/ask`) that queries the index and returns an answer with source titles, matching the chat's source chips.
- **Guardrails:** per-IP rate limit, max question length, hard monthly spend cap with the model provider, and retrieved text treated as data (prompt-injection defence from week 5).
- **Personal notes:** answering from a signed-in user's own daily log needs per-user filtering in the index. Leave it out until the public version works.
- **When:** after hub v0 is live. It doubles as a small RAG project for the portfolio.

### Backlog

- ~~Import demo (`localStorage`) progress into Supabase on first sign-in.~~ Done in v1 (offer on sign-in).
- `verified_on` stale check (flag entries older than 90 days), enrichment and weekly-digest workflows.
- Markdown notes section (Starlight or plain Astro content collections).
- Public, read-only progress page per user.

v1 follow-ups:

- **Apply `supabase/migrations/0002_v1_kinds.sql` to the live Supabase project and run `supabase/tests/rls_check.sql`.** Until then, signed-in writes of the new kinds (`card, quiz, retro, milestone, plan, rubric, project`) are rejected by the old check constraint and reverted.
- Optional `0003` backfill of `{ at }` on v0 `true` rows (research/05 §8.4).
- Offline outbox / sync status (research/02 §5.7); writes still revert on any failure.
- Scale Today's block minutes by `hours_weekday` / `hours_weekend` (today they only set expectations).
- Bundle: the island chunk is about 745 KB raw / 210 KB gzip (roadmap data about 136 KB raw, supabase-js, React screens for every route). Options, in order of safety: load `@supabase/supabase-js` with a dynamic import only when the env vars exist and the visitor signs in; split heavy content (quizzes, glossary, concepts) into lazy modules read by the screens that need them; `React.lazy` per destination with `startTransition` navigation (needs care: feature CSS must still be in the page's `<link>`s, and Celebrate/palette actions import feature code).
- Ask my learnings (real answers), below.

## Verification (v1 QA, 9 Dec 2026)

Playwright over the production build (`astro preview`): every route at 1440 and 390 px, light and dark, public and demo; axe-core 0 violations; no console errors except the expected 404 status on the 404 page; no horizontal overflow; landing → Try it free → onboarding → Today → tick → focus Done → capture → palette → week → quiz → review → Progress → weekly review → share card → sign-in dialog, hash redirects, deep-link reload, back/forward and theme toggle verified, and the main flows completed by keyboard only.

## Verification (v0)

1. `npm test` passes (plan logic). `npm run build` passes; breaking one YAML field fails the build.
2. `npm run dev` in the browser: every screen matches the design in light and dark mode, at desktop width and at 375 px.
3. No env vars: public browsing works, "Continue as demo" saves to `localStorage`, reload keeps progress.
4. With Supabase: sign up with email (signed in immediately), sign out, sign in again on localhost; tick a task, log hours, write a note, save a story, add spend; reload and a second browser both show the same data.
5. `supabase/tests/rls_check.sql` passes in the SQL editor: user B sees none of user A's rows.
6. Settings: change start date, "Start today", skip race; day number, dates and week 8 range update.
7. CI green on a PR; Cloudflare preview URL loads.
