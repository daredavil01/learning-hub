# Learning Hub v1 redesign: the spec

This is the single source of decisions for the v1 redesign. Research behind it is in `research/` (status-quo audit, UX proposal, visual identity, content schema notes, interactivity spec). Where this file and a research file disagree, this file wins.

Owner decisions (8 Dec 2026): anything goes technically; new visual identity; design for visitors/forkers and daily learners equally; add learning interactivity, a motivation layer and new curriculum content. Real "Ask my learnings" stays out of scope.

## 1. Principles

1. **One map, three lenses.** Plan is the shared, public curriculum. Today, Practice and Progress are personal views over it.
2. **Three interactions a day of bookkeeping, at most.** Doing the work logs the work (Focus mode ticks the block and records hours).
3. **Never shame, always offer a way back.** Falling behind gets catch-up options, rest tokens and undo, not red "Overdue" walls.
4. **Real pages, real URLs.** Public pages are pre-rendered HTML; the workspace hydrates on top.
5. **Content lives in `data/roadmap.yaml`.** No plan text in components.

## 2. Information architecture

| Destination | URL | Contains |
| --- | --- | --- |
| Landing (signed out only) | `/` | Hero with the live 60-day grid, the three tracks, the 8-week path, "Try it free" (instant demo), forker pitch, creator card |
| **Today** (do) | `/today`, `/today/d17` | Day header with pace chip, Now block, Later blocks, carried-over tasks, catch-up banner, Focus mode, capture, rest/race/complete states |
| **Plan** (see) | `/plan` (Path), `/plan/w3` (Week), `/plan/projects`, `/plan/projects/core-1`, `/plan/library`, `/plan/concepts` | Path with milestones, week pages (objectives, why, outcome, days, build steps, resources, quiz entry), projects with deliverables and rubrics, library (resources, costs, 2026 changes), concept map + glossary |
| **Practice** (drill) | `/practice`, `/practice/review`, `/practice/quiz/w3`, `/practice/stories`, `/practice/dsa`, `/practice/mocks` | FSRS review queue (questions, concepts, stories), weekly quizzes, STAR stories, DSA counters, mocks |
| **Progress** (reflect) | `/progress`, `/progress/log`, `/progress/review/w3`, `/progress/budget` | Overview (status sentence, streak, heatmap, hours by track, milestones), log timeline, weekly review ritual, budget |
| About | `/about`, `/fork` | What the plan is, creator, how to fork |

Header (workspace): logo · Today · Plan · Practice · Progress · search (⌘K) · capture (C) · avatar menu. Mobile: top bar (logo, search, avatar) + bottom bar (Today, Plan, + capture, Practice, Progress).
Header (public): logo · Plan · About · Fork · Sign in · **Try it free**.

Old hash URLs (`#/plan`, `#/journal`, …) redirect client-side to their new paths.

## 3. Architecture

- **Astro 7, one React 19 island**, rendered on every page with `client:load` and an initial `route` prop. Each URL is a real Astro page (`src/pages/**`), so the build emits static HTML per route (dynamic week/project/quiz pages via `getStaticPaths` from `roadmap.yaml`). Inside the island, navigation is client-side (`history.pushState`) through a tiny router (`src/lib/router.ts`) and `<Link>`.
- **State** moves from one prop object to React context: `useHub()` returns `{ data, mode, user, items, settings, plan, day, actions }`.
- **Folders:** `src/app/` (shell, router, context, palette, capture, settings, auth), `src/features/{landing,today,plan,practice,progress,about}/` each owning its screens, its `actions.ts` (palette commands) and its own CSS file `styles.css`. Shared primitives in `src/ui/`.
- **Styling:** `src/styles/tokens.css` (Signal Grid tokens + base elements, from `docs/redesign/assets/tokens.css`), `src/styles/app.css` (shell). Feature CSS imported by the feature. No inline styles except computed values (widths, colours from data).
- **Fonts:** Fontsource variable packages (Bricolage Grotesque, Geist, Geist Mono). No Google Fonts requests.
- **Pure logic in `src/lib/`**, each with `node --test` tests: `plan.ts` (existing), `srs.ts`, `activity.ts`, `quiz.ts`, `conceptmap.ts`, `fuzzy.ts`, `milestones.ts`, `share.ts`, `catchup.ts`, `capture.ts` (quick-capture parser), `router.ts`.

## 4. Data

### Content (`roadmap.yaml`)

Merge `docs/redesign/assets/new-content.yaml`: `week_guides`, `quizzes`, `glossary`, `concepts` (nodes, edges), `rubric_levels`, `rubrics`, `reviews`, `milestones`, plus 28 new `questions` appended (existing ids unchanged). Zod additions from `docs/redesign/research/04-content-schema-notes.md` with referential checks. Hard-coded plan text found by the audit (about 11 places) moves into the YAML.

### Progress kinds

Existing: `task, resource, checkpoint, deliverable, mock, dsa, flashcard, note, star, spend, hours, setting`.
New (migration `0002_v1_kinds.sql`): `card, quiz, retro, milestone, plan, rubric, project`.

| Kind | item_id | value |
| --- | --- | --- |
| `card` | `q:{questionId}`, `c:{conceptId}`, `s:{starId}` | FSRS `CardState` |
| `quiz` | `{weekId}.{newId}` | attempt `{ at, score, answers }` (append-only) |
| `retro` | week id | `{ at, answers, rating }` (no revert) |
| `milestone` | milestone id | `{ at }` (insert once) |
| `plan` | `shift.{newId}`, `catchup.{date}` | plan change record (append-only) |
| `rubric` | `{projectId}.{criterionId}` | `{ at, level }` |
| `project` | `{projectId}.{field}` (`repo`, `demo`, `result`) | string |

New writes on toggles store `{ at: ISO }` instead of `true`; readers accept both (`isDone`). Notes keep the string value (old open tabs can't read objects; `at` comes from the row's `updated_at` instead). Legacy `flashcard` ratings seed FSRS state via `fromLegacy`.

**Demo → account import:** on sign-up or sign-in from demo, offer to copy demo rows into the account (skip rows that already exist).

## 5. Key flows

- **First visit:** Landing explains the plan with 0 clicks. "Try it free" → 3-step onboarding (start date [today / next Monday / pick], hours per day, race or no race) → Today. Skippable in one click.
- **Daily loop:** open → Now block shows what to do → Start focus (timer) → Done ticks the block and logs its minutes to the block's track → capture prompt. Manual tick is one click.
- **Quick capture (C / +):** one line parsed by `capture.ts`: `45m build`, `1.5h learn`, `$2.40 openai embeddings`, `stuck: …`, anything else is a note on the current day.
- **Falling behind:** pace chip ("2 days behind"). Banner offers: carry over up to 2 tasks, plan a catch-up day, or shift the start date (preview + undo). Streak survives missed days via freezes (rest tokens).
- **Plan complete (day > 60):** Today shows a finish screen: summary, share card, "Start a new run" (new start date, progress kept under history) and "Keep practising".
- **Weekly review:** Progress › Review w3: 4 steps (look back stats, reflection prompts from `reviews`, rubric self-ratings for the week's project, set next week focus). Creates a `retro` row and may trigger milestones.
- **Practice:** due queue (FSRS, new cards unlock in the week their topic is taught, 5 new a day). Space flips, 1–4 grades, U undo. Quizzes: 70% pass, missed questions become cards.
- **Public → workspace:** any personal action on a public page opens a small popover "Track this? Try it (no account) · Sign in".

## 6. Motivation layer

Streak (`activity.ts`), freezes, milestones from `roadmap.yaml` (`milestones.ts`, celebrated once; confetti default `on`, off under `prefers-reduced-motion`), weekly review, share card (SVG → PNG in the browser).

## 7. Visual identity: Signal Grid

See `research/03-visual-identity.md`. Cool paper / night ink, ultramarine `--c-ink`, volt `--c-signal` rationed to one "now" element per view, track colours learn = cyan, build = amber, interview = rose. Bricolage Grotesque (display), Geist (UI), Geist Mono (data). The 60-day grid is the signature: logo, landing hero, progress heatmap. `public/logo.svg`, `public/favicon.svg` and `LogoMark` change together.

## 8. Accessibility (floor: WCAG 2.2 AA)

Contrast pairs checked by `docs/redesign/assets/check-contrast.mjs`; 24 px minimum targets; dialogs trap and return focus; route changes set `document.title` and move focus to the `h1`; palette is an ARIA combobox; single-key shortcuts can be turned off; everything works by keyboard; `prefers-reduced-motion` respected; public pages render without JS.

## 9. Build plan (sub-agents)

1. **Foundation** (sequential): tokens, fonts, logo; Astro pages + router + shell + context + palette registry + capture + settings + auth/demo/import; content merge + Zod; lib modules + tests; store kinds + migration + RLS check; feature folder stubs.
2. **Features in parallel**, each owning only its `src/features/<area>/` folder: Landing + About/Fork + Onboarding · Today · Plan · Practice · Progress.
3. **QA + polish**: screenshots of every route (desktop/mobile, light/dark), keyboard + a11y pass, fixes, docs (changelog, lessons, plan, CLAUDE.md, README).
