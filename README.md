<img src="public/logo.svg" alt="Learning Hub" width="313">

# Learning Hub

A public, forkable tracker for the [AI Architect 60-Day Plan](AI%20Architect%2060-Day%20Plan%20—%20Consolidated.md). Live at [learn.sankettambare.in](https://learn.sankettambare.in).

- **Today**: what to do now. Daily blocks across three tracks (learn, build, interview), a focus timer that ticks the block and logs its hours, quick capture, and a kind way back when you fall behind (shift the plan, plan a catch-up day, or skip ahead, all undoable).
- **Plan**: the 8-week path with checkpoints, week pages, four portfolio projects with rubrics, a filterable library of 55 resources, the 2026 changes that matter, and a concept map with glossary.
- **Practice**: spaced-repetition review (FSRS) of interview questions, concepts and your own STAR stories; weekly self-checks; DSA counters; mock interviews with scorecards.
- **Progress**: a 60-day heatmap, streak with rest tokens, hours by track against the plan, milestones, a weekly review ritual, a budget log and a share card.
- ⌘K command palette and `C` quick capture (`45m build`, `$2.40 openai`, `stuck: …`) everywhere.

Visitors can read every page. **Try it free** keeps progress in the browser (no account); **Sign in** (email + password) syncs it through Supabase.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:4321. Without Supabase settings the hub still works in demo mode.

```bash
npm test         # pure modules + roadmap.yaml validation
npm run build    # static site in dist/, fails if roadmap.yaml is invalid
```

## Make it yours (fork)

The whole plan, and every piece of screen copy, is one file: `data/roadmap.yaml`. The in-app guide at [`/fork`](https://learn.sankettambare.in/fork) walks through it; in short:

1. Fork, clone, `npm install`, `npm run dev`.
2. Rewrite `data/roadmap.yaml`: weeks, resources, projects, checkpoints, questions, quizzes, glossary, concepts, milestones and `copy`. `npm test` tells you exactly which entry is wrong. Keep existing `id`s stable once people have progress against them.
3. `meta.start_date` is the date the public pages show. New users start on the day they begin (or pick a date in onboarding / Settings).
4. Remove the `race: true` week if you have no race, or keep it: users can switch it off in Settings.
5. Deploy the static `dist/` (below). Supabase is optional: without it the hub runs in demo mode.

## Supabase setup (sign-in and sync)

1. Create a Supabase project (the free plan is enough).
2. Apply the migrations (creates the `progress` table with row-level security), with the [Supabase CLI](https://supabase.com/docs/guides/cli):

   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   Or paste [`0001_progress.sql`](supabase/migrations/0001_progress.sql) and then [`0002_v1_kinds.sql`](supabase/migrations/0002_v1_kinds.sql) into the **SQL Editor**, in that order.
3. Check row-level security. It should return `RLS check passed`, and it rolls back its test data:

   ```bash
   supabase db query --linked -f supabase/tests/rls_check.sql
   ```
4. In **Authentication → Sign In / Providers**, keep **Email** enabled and turn **Confirm email** off, so sign-up signs the user in straight away. (Turn it back on if you want verified addresses; the app then shows "Check your inbox" after sign-up.)
5. In **Authentication → URL Configuration**, set **Site URL** to your production URL and add both redirect URLs:
   - `http://localhost:4321`
   - `https://learn.sankettambare.in` (your domain)
6. Copy `.env.example` to `.env` and fill in the project URL and **publishable** key (Project Settings → API Keys). Never put the secret or `service_role` key here: everything in `PUBLIC_*` ships to the browser.

Password reset links open the hub and ask for a new password. Open the link in the same browser you requested it from.

## Deploy (Cloudflare)

Connect the GitHub repository in Cloudflare (Workers & Pages → Create → import repository):

- Build command: `npm run build`
- Output directory: `dist`
- Custom domain: `learn.sankettambare.in`

Set the Supabase values from `.env` with wrangler, so they never appear in a terminal or chat (repeat with `--env preview` for preview builds):

```bash
node --env-file=.env -e "process.stdout.write(process.env.PUBLIC_SUPABASE_URL)" | npx wrangler pages secret put PUBLIC_SUPABASE_URL --project-name learning-hub
node --env-file=.env -e "process.stdout.write(process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY)" | npx wrangler pages secret put PUBLIC_SUPABASE_PUBLISHABLE_KEY --project-name learning-hub
```

Every push to `main` then builds and deploys. Cloudflare installs with its own npm (10.x), so if you regenerate `package-lock.json`, check it with `npx npm@10.9.2 ci --dry-run`.

The site is static: every route is a pre-rendered HTML file (`/plan/w3` → `plan/w3.html`), so no server fallback is needed. Old v0 hash links (`#/journal`) redirect in the browser.

## How it's built

- Astro 7, one React 19 island on every page (`src/app/App.tsx`); each URL is a real page in `src/pages/`, pre-rendered for visitors and hydrated into the workspace. A small client router keeps navigation in the island.
- `src/features/{landing,today,plan,practice,progress,about}/`: screens, palette actions and CSS per destination. `src/app/`: shell, router, hub context (`useHub()`), palette, capture, settings, auth. `src/ui/`: shared primitives, including the 60-day `DayGrid`.
- `data/roadmap.yaml` → validated by Zod in `src/lib/roadmap.ts` at build time and served to the island as one shared module.
- Pure logic with `node --test` tests in `src/lib/`: plan, spaced repetition, streaks, quizzes, catch-up, milestones, share card, fuzzy search, capture parser, router.
- `src/lib/store.ts`: one row per tick, note, story, card, spend or hours entry (`progress(user_id, kind, item_id, value)`), in Supabase when signed in or `localStorage` in demo mode.
- Styling: "Signal Grid" tokens in `src/styles/tokens.css`, shell and primitives in `src/styles/app.css`, one `styles.css` per feature. Fonts via Fontsource.

Decisions: [`docs/redesign/spec.md`](docs/redesign/spec.md); code map: [`docs/redesign/handoff.md`](docs/redesign/handoff.md). Plan, changelog and lessons: [`docs/`](docs/).

## Contributing

Fix a broken link or add a resource by editing `data/roadmap.yaml` and opening a pull request. CI runs the tests, the build and a link check. Link to non-commercially licensed repos (`license: link-only`); never copy their content.

## License

Code: MIT ([LICENSE](LICENSE)). Notes and plan content: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
