# Learning Hub: status-quo audit (pre-redesign)

Audited 2026-12-08 at commit `87a8f3b` (4 commits total). No repo files were modified.
Screenshots (deviceScaleFactor 1): `/tmp/claude-0/s/307858780634/scratchpad/audit/shots/`
- `desk-<route>.png` / `mob-<route>.png`: all 14 routes, demo mode, **real date** (2026-12-08, which is past the plan's end, so it clamps to day 60).
- `*-mid-*.png`: clock frozen at Tue 6 Oct 2026 (day 9, week 2) with a little seeded progress. `*-mid-day6-sat`, `*-mid-day55-rest`, `*-mid-day56-race` show the weekend, rest and race layouts.
- `*-public-today`, `*-public-signin-dialog`, `*-after-demo`, `*-menu`, `*-settings`, `*-focus`, `*-star-editor`, `desk-dark-today`: first visit, overlays and dark mode.
- Desktop is 1440x900, mobile is 390x844. The build has no Supabase env vars, so the sign-in dialog shows demo only.

---

## 0. Headline facts

- **The plan is over and the app has no "after" state.** Start date 2026-09-28 + 60 days = 26 Nov. `dayFor` clamps to 60 (`plan.ts:51-55`), so today the live site shows "Final stretch · Day 60". Checkpoints shows day 60 as **"Due today"** and the other six as "Overdue" (`desk-checkpoints.png`). The Dashboard shows "0 days left". Nothing says the plan is finished, and there is no path to a next cycle.
- **14 hash routes, 5 nav groups, 1 page.** The whole UI is one `client:only` React island (`index.astro:32`). Without JS the HTML is empty apart from a noscript line. `index.html` is 76 KB because the full roadmap is serialised into it. JS is about 300 KB raw (client 208 KB + App 78 KB).
- **One generic progress table** (`progress(user_id, kind, item_id, value jsonb)`) with 12 kinds. This is the most reusable asset.
- **Tests cover only plan logic and the YAML schema**: 4 tests, `node --test`. There is no UI, store or type check in CI. `astro build` does not type-check TSX.
- `design-files/` is git-ignored and **not in the repo**, so the redesign team does not have the original design reference.

---

## 1. Inventory

### 1.1 `data/roadmap.yaml` (1,065 lines). Top-level sections

| Section | Count / shape | Notes |
|---|---|---|
| `meta` | name "Learning Hub", title, `start_date` 2026-09-28, `days` 60, `hours` {learn 45, build 65, interview 35} = 145 h, `budget_cap_usd` 20, `repo`, `plan_doc` | |
| `author` | name, role, `bio[]`, `links[]` (9) | Creator screen |
| `about` | intro, `constraints[]`, `tracks{learn,build,interview}`, `rhythm{weekdays[],weekends[]}` | About screen |
| `weeks` | **10 phases**: w1–w8 (numbered), `race` (days 55–56, `race: true`, event "Khadakwasla Ultra"), `final` (57–60) | Fields: id, number?, short, start, end, title, learn, build, build_sub?, interview, dsa?, race?, event?, project?, build_steps[] (0–8, 63 total), build_links[] {label,url} |
| `resources` | **55**. Category: video 3, course 10, docs 10, book 5, essay 8, repo 11, tool 6, standard 2. Priority: must 30 / recommended 19 / optional 6. Per week: w1 7, w2 5, w3 6, w4 6, w5 7, w6 9, w7 5, w8 7, final 3. 32 have `verified_on` (all `2026-09-25`, now more than 70 days old). 2 are `license: link-only`. 3 have no url. | Fields: id, week, title, url?, category, type?, cost, time, priority, verified_on?, license?, why |
| `checkpoints` | **7**: days 7, 14, 28, 42, 49, 54, 60 | id, day, title |
| `projects` | **4** core projects (core-1 wks 2–4, core-2 5–6, core-3 7, core-4 8) | id, number, title, weeks (text), summary, proves, study |
| `deliverables` | **4** strings (README, Architecture diagram, Eval results, 2-minute demo video) | Shared by all 4 projects |
| `readme_template` | 5 strings | |
| `existing_projects` | 6 {name, what, role} | |
| `ideas` | 7 {name, verdict} | |
| `questions` | **12** flashcards {id, q, points[]} | |
| `dsa` | **8** topics {id, label, target}. Targets sum to 50 | Not linked to `weeks[].dsa` (free text) |
| `mocks` | **4** {id, title, when (free text)} | Not linked to plan days |
| `interview_loops` | 3 strings | |
| `stars` | **8** slots {id, prompt, sample?}. 2 have samples | |
| `costs` | 9 {item, cost, note} | |
| `ecosystem` | 10 {date, tag ∈ Standard/Spec/Security/Tooling/Acquisition, title, meaning, url?} | |

### 1.2 Zod schema (`src/lib/roadmap.ts`)
- `strictObject` everywhere, so unknown keys fail. Helpers: `text` (non-empty), `slug` `/^[a-z0-9-]+$/`, `isoDate`, `day` (int ≥ 1), `z.url()`.
- Enums: resource `category` (8), `priority` (3), ecosystem `tag` (5). `license: z.literal('link-only')`.
- `superRefine` cross-checks (lines 103-129):
  - weeks tile days 1..`meta.days` with no gaps;
  - at most one `race` week, and it is not the first;
  - `resource.week` must be a known week;
  - checkpoint day ≤ days;
  - `week.project` must be a known project;
  - no duplicate ids in weeks, resources, checkpoints, projects, questions, dsa, mocks and stars.
- `loadRoadmap()` runs at **build time only** (Astro frontmatter and tests). An invalid file fails `npm test` and `npm run build`.

### 1.3 Progress storage (`src/lib/store.ts`, migration `0001_progress.sql`)
Flat map `"${kind}:${item_id}" → JSON`. Local key `ai60-hub-progress`. Supabase loads all rows paged by 1,000 and upserts on PK `(user_id, kind, item_id)`.

| Kind | item_id format | value | Written by |
|---|---|---|---|
| `task` | `d{day}-{i}` (i = 0..3, see §2) **and** `build-{weekId}-{i}` (build steps, positional) | `true` | Today checks, FocusMode "Mark done", BuildDetails (Today + Plan) |
| `resource` | resource id | `true` | Today panel, Plan panel, Resources (table + cards) |
| `checkpoint` | checkpoint id | `true` | Checkpoints |
| `deliverable` | `{projectId}-{i}` (positional index into `deliverables`) | `true` | Projects, BuildDetails (Today + Plan) |
| `mock` | mock id | `true` | Interview |
| `dsa` | dsa topic id | number (0 removes the row) | Interview ± counters |
| `flashcard` | question id | `'again'｜'good'｜'easy'` (last rating only) | Interview |
| `note` | `String(day)` | string (empty removes the row) | Today capture, Daily log (same key) |
| `star` | star slot id | `{title,tags,s,t,a,r}` | StarEditor |
| `spend` | `newId()` (time-based) | `{prov, amt, note, day}` | Budget add/remove |
| `hours` | `newId()` | `{track, h, day}` (append-only) | Today +15m/+30m/+1h, FocusMode on exit |
| `setting` | `start_date`, `skip_race` | ISO string / `true` | Settings dialog |

Other `localStorage` keys (per device, not synced): `ai60-mode` (`'demo'`), `ai60-theme`, `ai60-res-view`.

DB constraints: `item_id` 1–100 chars, `value` ≤ 20,000 bytes, 5,000-row cap per user (trigger), RLS select/insert/update/delete on `auth.uid() = user_id`, `anon` revoked.

### 1.4 Screens (`src/components/screens/*.tsx`) and overlays

| Route | File (lines) | Reads (roadmap) | Writes (kinds) | Notes |
|---|---|---|---|---|
| `#/today` (default) | Today.tsx (175) + BuildDetails.tsx (66) | weeks (phase), resources (week + musts), projects, deliverables, checkpoints, meta.hours | task, resource, deliverable, note, hours | Day stepper, task cards with Focus, build details (expanded by default), capture box; sidebar: Log time, This week, Resources this week, Next checkpoint. Rest and race "hero" variants |
| `#/dashboard` | Dashboard.tsx (96) | weeks, checkpoints, resources, questions, projects, deliverables, meta.hours | none (read-only) | 6 KPIs, 60-day grid (click a day opens Today), hours by track, core project bars |
| `#/plan` | Plan.tsx (96) + BuildDetails | weeks, checkpoints, resources, projects, deliverables | task (build-*), deliverable, resource | Phase list + selected-week detail, day chips (open Today) |
| `#/checkpoints` | Checkpoints.tsx (52) | checkpoints, race week | checkpoint | Timeline; the race is a synthetic row |
| `#/resources` | Resources.tsx (128) | resources, weeks | resource | Search + week/type/priority filters (filter state lives in App) + table/cards toggle |
| `#/projects` | Projects.tsx (77) | projects, deliverables, readme_template, existing_projects, ideas | deliverable | |
| `#/journal` ("Daily log") | Journal.tsx (58) | weeks | note | Lists only today, the selected day and days that have notes; hard-coded SAMPLE |
| `#/budget` | Budget.tsx (87) | meta.budget_cap_usd, costs | spend | Hard-coded providers and risk text |
| `#/interview` | Interview.tsx (110) | questions, dsa, mocks, interview_loops | flashcard, dsa, mock | Sequential flashcards, no scheduling |
| `#/stars` | Stars.tsx (53) + StarEditor | stars | star | |
| `#/ecosystem` | Ecosystem.tsx (34) | ecosystem | none | Static; hard-coded "Staying current" |
| `#/ask` | Ask.tsx (93) | weeks (via plan) | none | **Fake chat**: regex → canned answers, 750 ms fake delay, "Coming soon" shown twice |
| `#/about` | About.tsx (78) | meta, about | none | |
| `#/creator` | Creator.tsx (51) | author, meta | none | |

| Overlay | File | Trigger | Writes |
|---|---|---|---|
| SignInDialog (sign-in / sign-up / forgot views + "Continue as demo") | Dialogs.tsx:24 | header button, banner, any gated action, About | none (Supabase auth) |
| ResetPasswordDialog | Dialogs.tsx:101 | `PASSWORD_RECOVERY` auth event | none (auth) |
| SettingsDialog (start date, Start today, default, include race, sign out) | Dialogs.tsx:147 | avatar, menu sheet | setting |
| StarEditor | Dialogs.tsx:185 | Write story / Edit | star |
| FocusMode (full-screen timer, wall-clock based, +5 min, Pause, Mark done, Exit) | Dialogs.tsx:208 | "Focus" on any task | hours (elapsed), task |
| Menu sheet "All pages" | App.tsx:312 | hamburger (always visible) | none |
| Error banner / public banner | App.tsx:271-286 | | |

`App.tsx` (410 lines) owns mode, items, routing, dialogs, derived stats (hours, spend, streak, checkpoints) and passes a 30-member `hub` object to every screen.

---

## 2. Plan logic (`src/lib/plan.ts`, 114 lines)

- **Settings**: `{startDate, skipRace}`, stored as `setting:start_date` / `setting:skip_race`. The default start is `meta.start_date`.
- **Phases**: `phasesFor(weeks, skipRace)`. When the race is skipped, its days go to the previous week (w8 becomes 50–56). There are then no rest or race days.
- **Day N**: `dayFor(now) = round((localMidnight(now) − start)/1 day) + 1`, **clamped to 1..60**. The clamp means pre-start shows day 1 (plus a "Plan starts in N days" pill) and post-end shows day 60 forever. `startsIn(now)` gives days until start.
- **Dates**: local time; `dowOf` Mon=0..Sun=6; formatters `fmtD`, `fmtLong`, `fmtFull`.
- **Rest/race**: `isRestDay(d)` = race.start ≤ d < race.end (day 55). `isRaceDay(d)` = race.end (day 56). Race-phase days have **no tasks**.
- **Task blocks** `tasksFor(d)` → `Task{id:"d{d}-{i}", kind, hours(track), min, title, sub, url?}`:

| Day type | i=0 | i=1 | i=2 | i=3 |
|---|---|---|---|---|
| Weekday Mon/Wed/Fri | learn 50 min: `musts[dow % musts.length]` of the week (title, why, url) or `week.learn` | build 55 min `week.build` | (none) | capture 15 min (counts as learn) |
| Weekday Tue/Thu | learn 50 | build **25** | interview 30 "DSA: {week.dsa}" | capture 15 |
| Sat/Sun (numbered week) | build 135 "Deep build block" | interview 45 "Design practice" | learn 30 "Weekly review" | (none) |
| Un-numbered phase (final days) | learn 45 "Revise…" | build 45 | interview 30 (mock on the first day, else STAR) | (none) |

- 190 blocks in total with the defaults. Task copy for weekends, final days and capture is **hard-coded in plan.ts** (not in YAML).
- **Id fragility**: ids are positional and depend on the weekday, so **changing the start date silently re-maps existing ticks** to different blocks (`d3-0` can be a weekday learn block or a weekend build block). Weeks with 3 musts repeat a resource on Thu/Fri (`dow % 3`), and weekday learn coverage of musts is partial.
- Derived in App.tsx:
  - streak = consecutive days (back from today) with **≥ 1** block done, skipping race days;
  - `dayDone(d)`;
  - `nextCp` = first checkpoint with day ≥ today that is not done;
  - hours totals by summing `hours:*`.
- Tests (`plan.test.ts`, 4 tests): every day has a phase; race/skip-race; dates and clamping; block kinds per weekday/weekend/final; unique ids; learn block links its resource.

---

## 3. Current user flows

### 3.1 First visit (public mode, `mob-public-today.png`, `desk-public-today.png`)
1. Lands on `#/today` with a green banner ("You're browsing the public plan…"), a header **Sign in** button and the full Today view with live-looking checkboxes, +15m buttons, Focus and a capture box.
2. Any write action (check, +hours, Focus, typing in a note or spend field, rating, editing a story) opens the sign-in dialog. **The attempted action is dropped**: after choosing demo, the user must click again. Focusing a textarea blurs it and opens the dialog.
3. There is no landing or explainer: the About page is only reachable via the menu or footer.

### 3.2 Sign in / sign up (Supabase configured)
- Dialog with 3 views (sign in → "Create an account" / "Forgot password?"). Sign-up signs in immediately (email confirmation off). The reset link opens the app → `ResetPasswordDialog`.
- **Demo progress is not migrated on sign-in** (backlog item in docs/plan.md). Demo and account are separate worlds.
- Sign-out in demo clears `ai60-mode` but leaves the local progress, so re-entering demo restores it.

### 3.3 Demo
"Continue as demo" (dialog) → `ai60-mode=demo`, avatar "DL". Same UI as signed-in; data in `localStorage`.

### 3.4 Daily loop (demo, desktop, landing on Today)

| Task | Clicks (desktop) | Clicks (mobile 390) | Notes |
|---|---|---|---|
| Mark today's block done | **1** | 1 (first block is above the fold) | Public: 1 → dialog → demo → 1 again = **3** |
| Start a focus timer | 1 | 1 | Full-screen; Exit logs elapsed hours; Mark done logs + ticks |
| Log hours (preset) | 1 (+15m/+30m/+1h) | 1 **after scrolling past all tasks, 7 build steps (expanded by default) and the capture box**, about 2,300 px down | 2.5 h = 3 clicks. **No list, edit or undo of hour entries anywhere**, so a mis-click is permanent in the UI |
| Open this week's resource | 1 (Today sidebar) | 1 after a long scroll | Learn block title also links the day's resource |
| Find a resource for this week in the library | 2 (Today "Open in library" pre-filters) or 3 (header Resources → week select → pick) | 3 (menu → Resources → week select) | Resources defaults to "All weeks", not the current week |
| Tick resource done | 1 | 1 | Separate from ticking the learn block that is that resource, so the user ticks twice |
| Write daily note | 1 (focus capture box) | scroll + 1 | Or menu → Daily log → type (2 + typing) |
| Tick a build step / deliverable | 1 (inside expanded build details) | 1 | Same item editable in 3 places |
| View another day | 1 (arrows) / 2 (Dashboard → cell) | same | Header still highlights "Today" when viewing day 55 |

### 3.5 End of week (weekend blocks: Deep build, Design practice, Weekly review)
- No weekly review surface exists. "Weekly review" is just a 30-min block whose sub-text says "Update progress, read your 3–4 sources, write a short weekly note". There is no weekly note kind, the user writes it in the daily capture.
- Checkpoint: Today "Next checkpoint" card → Checkpoints → tick = 2 clicks. Checkpoints are not ticked from Today and are not linked to evidence (URL).
- Week progress is visible only as thin bars on Plan.

### 3.6 Interview prep
- Flashcard: menu → Interview prep (desktop: menu + 1 = 2) → Reveal → Again/Good/Easy = **4 clicks**; auto-advances. Order is fixed with no spaced repetition; "Again" cards do not return. The card index resets to Q1 on every visit.
- DSA: 2 nav + 1 per problem (±). Mocks: 2 nav + 1.
- STAR: menu → STAR stories → Write story → 6 fields → Save = 4 clicks + typing. Saving a sample unchanged counts as "written".

### 3.7 Other
- Spend: menu → Budget → amount (+ note) → Add = 3 + typing. Invalid amounts fail silently (`Budget.tsx:20`).
- Settings: avatar → dialog. Changing the start date re-maps ticks (see §2).

---

## 4. UX problems, ranked

### P0: broken or misleading
1. **No post-plan state.** Today is stuck on day 60 ("Final stretch"); day 60 is "Due today" on Checkpoints 12 days after the end; Dashboard says "0 days left". Nothing marks completion and there is no restart or next-cycle flow. `plan.ts:51-55`, `Checkpoints.tsx:21-23`, `desk-today.png`, `desk-checkpoints.png`.
2. **Start-date change silently corrupts progress meaning.** Positional `d{day}-{i}` ids depend on the weekday (`plan.ts:69-99`). The same applies to `build-{week}-{i}` and `{project}-{i}` (positional, `BuildDetails.tsx:8`): reordering YAML lists re-maps ticks, which breaks the "ids never change" convention.
3. **Hours are irreversible.** Append-only entries with no UI to list or delete them (`App.tsx:166-171`, `Today.tsx:22`). Focus/+hours log `day: today`, not the day being viewed (`App.tsx:223, 371`).
4. **Gated actions are lost.** The first click after "Continue as demo" does nothing visible; the user must repeat it (`App.tsx:149-152`). Text boxes blur on focus in public mode (`App.tsx:228`).

### P1: information architecture
5. **14 pages for what is basically 4 jobs** (do today's work, see progress, look up material, prepare for interviews). The header shows 4, and 10 are only in the hamburger sheet + footer sitemap (`App.tsx:25-35`). Below 1080 px the header nav is hidden entirely (`hub.css:42-46`), including tablets and 1024-px laptops.
6. **Heavy redundancy** (same data, different widgets):

| Data | Shown on |
|---|---|
| Week's learn/build/interview text | Today "This week", Plan tracks, (About tracks, generic) |
| Week resources + done ticks | Today sidebar, Plan panel, Resources (filtered) |
| BuildDetails (steps, project, deliverables, refs) | Today and Plan (same component); deliverables also on Projects and Dashboard |
| Hours by track | Today "Log time", Dashboard (same `HoursRows`) |
| Checkpoints | Today card, Dashboard KPI + grid dots, Plan strip, Checkpoints page |
| Day navigation | Today arrows, Dashboard grid, Plan day chips |
| Daily note | Today capture, Daily log (same key) |
| Learn block vs resource tick | Same resource ticked separately as `task` and `resource` |
| Sign-in prompts | Banner, header button, gate dialog, About button |
| All-pages list | Menu sheet and footer sitemap (both list all 14) |

7. **Dead ends and low-value pages:**
   - Ask = fake chat with canned regex answers (`Ask.tsx:12-31`), labelled "Coming soon" twice.
   - Ecosystem, Creator and About are static read-only content.
   - Rest/race day shows only a hero with nothing actionable: no capture, no log time (`desk-mid-day55-rest.png`).
   - Journal cannot browse arbitrary past days, only days with notes plus today and the selected day (`Journal.tsx:16`).
8. **Disconnected interview data.** `weeks[].dsa` text vs `dsa[]` counters, `mocks[].when` free text vs plan days, and questions are not tied to weeks. Interview blocks on Today do not link to Interview prep, DSA counters or mocks.
9. **Weekly review has no home** (§3.5). Checkpoints have no evidence link even though the copy says "Each one is something you can link to".

### P1: mobile (390 px)
10. **Today is 3,726 px tall** (`mob-mid-today.png`). Build details are expanded by default (`Today.tsx:42`), so Log time, This week and Resources sit about 2,300 px down. The Focus button takes about 90 px of each card's width, so titles wrap to 3–4 lines.
11. **Resources defaults to a table** on mobile. Cost/Time/Priority/Status are off-screen behind horizontal scroll (`crop-mob-resources.png`); the page is 5,356 px.
12. **Plan on mobile**: tapping a week updates a detail panel that sits below the 10-row list, out of view with no scroll (`crop-mob-mid-plan.png`). Projects is 3,992 px.
13. No bottom nav; every non-top page needs hamburger → item. The menu sheet on a phone is full-screen with 14 large serif items (`mob-menu.png`).

### P2: accessibility
14. **Contrast**: light text `#fffaf2` on accent `#c67139` is **3.47:1** (all `.btn-accent`, "Sign in", "Write story", "Reveal outline", which are 13–15 px, not large text), so it fails AA. Check-circle border `neutral-500` on surface is **2.15:1**, which fails non-text 3:1. Avatar text is 3.59:1.
15. **Targets**: `.check.sm` is 18 px and `.check` 20 px (`hub.css:112-116`). Flashcard dots, the +15m pills and spend-remove (24 px) are small. 103–122 controls on Resources are under 24 px.
16. **Dialogs and the menu sheet** have `aria-modal` but no focus trap, no initial focus (Settings, menu) and no focus return. FocusMode ignores Escape. Route changes do not move focus or change `document.title` (constant "Learning Hub").
17. Day-grid status is colour-only (meaning only in `title`). Pills and kickers use 11–12 px text throughout (`hub.css:74-75, 95`).
18. `client:only` means no server-rendered content. Fonts come from Google Fonts (third-party request, FOUT).

### P2: visual hierarchy and craft
19. Everything is a beige rounded panel on a beige page (`--color-bg #f5ead8`, surface `#ebddc5`): low figure/ground separation. The heavy Caprasimo display face is used for h1s, buttons, numbers and menu items alike. Primary actions (tick, log) look like secondary chips.
20. Today puts three equal-weight sidebar panels beside the tasks. The single most important number (what's left today) is the small lede "1 of 4 done".
21. **237 inline `style={{}}` objects** across components (Today 39, Projects 21, Interview 20, Budget 19, Dialogs 19, Creator 17). Layout is mixed between CSS and JSX, and there is a single breakpoint (1080 px).
22. **Hard-coded plan content** in components, breaking the "roadmap.yaml is the only source" rule:
   - `Budget.tsx` PROVIDERS and risk text (lines 6, 79-81);
   - `Ecosystem.tsx` "Staying current" (28-31);
   - `Interview.tsx` lede and DSA note (32, 82);
   - `Dashboard.tsx:74` hours budget;
   - `Journal.tsx` SAMPLE;
   - `Ask.tsx` answers;
   - `Projects.tsx:10` "Four upgrades";
   - `Stars.tsx:15` "Eight stories";
   - `About.tsx:42` "2 h / 3–4 h";
   - `Today.tsx:65` rest copy;
   - `plan.ts` block titles.
23. Copy and doc drift: README says 13 screens, plan.md says 12 + 2, there are 14 routes. `verified_on` dates are all 2026-09-25 and now stale, with no staleness flag (backlog).

---

## 5. Keep vs throw away

| Keep (high value, low coupling) | Why |
|---|---|
| `data/roadmap.yaml` content + ids | Single source of truth; ids are referenced by saved progress |
| `src/lib/roadmap.ts` Zod schema + cross-refs | Fails the build on bad data; fork-friendly |
| `src/lib/plan.ts` core (phases, skip-race, date math, `dayFor`/`startsIn`) + `plan.test.ts` | Pure, tested. **But** redesign the task-id scheme (stable content ids, not `d{day}-{i}` positions) and move block templates into YAML |
| `progress` table design, RLS, 5k row cap, `rls_check.sql`, `Store` interface (load/set/remove), paging | Generic, safe, already applied in prod |
| Optimistic write + revert pattern; notes never revert | Matches conventions |
| `NoteBox` debounce/flush-on-unmount; FocusMode wall-clock timer | Correct, subtle logic |
| Auth details: defer inside `onAuthStateChange`, PKCE, PGRST205 message, reset flow | Hard-won (docs/lessons.md) |
| Pre-paint theme script, logo/favicon/`LogoMark` set | Small, working |
| CI (test + build), lychee link check, Node 24 / npm-10 lockfile lesson | Infra works on Cloudflare |

| Throw away / rebuild |
|---|
| 14-page IA, menu sheet + footer sitemap duplication, the NAV_GROUPS structure |
| `App.tsx` "hub" god-object prop drilling (410 lines) |
| 237 inline styles and `hub.css` app classes; probably the Organic palette too (contrast failures) |
| Ask fake chat (re-add only with the real Worker + AI Search in docs/plan.md) |
| Separate Daily log, Checkpoints, Ecosystem, Creator and About pages as standalone destinations (fold in) |
| Public-mode gating that drops the action; demo/account split without migration |
| Duplicate tick paths (learn block vs resource; build steps/deliverables in 3 places) |

---

## 6. Constraints the redesign must respect

- **Tests**: `npm test` = `node --test "src/lib/*.test.ts"` (Node type stripping; CI uses Node 24, and it ran here on Node 22.23). Also validates `roadmap.yaml`. A bad YAML entry must keep failing both test and build.
- **CI**: `.github/workflows/ci.yml` runs `npm ci` → `npm test` → `npm run build` on push to main and on PRs. `links.yml` runs lychee on `data/roadmap.yaml`, `README.md` and `docs` (fails on PR; weekly cron opens an issue).
- **Hosting**: Cloudflare git integration builds `npm run build` → static `dist/` with **npm 10.9.2** (check with `npx npm@10.9.2 ci --dry-run`). There is no server, so routing must work statically (hash routes today; real paths would need per-route HTML or a `_redirects` SPA fallback). Env: `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY` only (publishable key, never service_role), baked in at build time. A fork with no env must still work in demo/local mode.
- **Supabase**:
  - New progress kinds need both the `Kind` type in `store.ts` **and** a new migration altering the `kind` check constraint (`0001` is already applied in prod; never edit it).
  - Every table gets RLS `auth.uid() = user_id` plus an extension of `rls_check.sql`.
  - Free plan (2 projects per org); 5,000 rows per user cap; PostgREST pages at 1,000 rows.
  - Email + password auth, confirmation off.
- **Data rules**:
  - Published `id`s never change; saved progress has no FK. Any id-scheme change needs a migration or mapping for existing `task:d*` rows.
  - Personal progress is never in git.
  - Hours and spend are append-only entries.
  - Writes are optimistic with revert (notes excepted).
- **Licence**: `license: link-only` resources (2 today, NirDiamant repos) may only be linked, never copied or embedded. Code is MIT, notes are CC BY 4.0. The footer and About state this.
- **Docs**: every change updates `docs/changelog.md` [Unreleased], `docs/lessons.md` (when something is surprising) and `docs/plan.md` (scope or decisions). Logo changes must update `logo.svg`, `favicon.svg` and `LogoMark` together (the wordmark is outlined paths).
