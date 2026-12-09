# Lessons

Things that surprised us or cost time. Newest first. Format: date, what happened, what to do next time.

## 2026-12-09

- **Hover panels must not move the layout.** An `auto`-width hero column containing `white-space: nowrap` text that changes on hover re-wrapped the headline on every hover, moving the CTA between mousedown and mouseup so clicks were lost. Give hover-driven panels a fixed height and `contain: inline-size`.
- **SVG drawn into `<img>` cannot load web fonts.** For the share card (canvas → PNG), import the woff2 files with Vite `?url`, fetch them once and inline them as base64 `@font-face` rules inside the SVG's `<style>`; same origin, so the canvas is not tainted. Variable fonts work with a `font-weight: 100 900` range.
- **A modal `<dialog>` makes everything else inert, including toasts.** A `z-index` cannot lift them over the backdrop. The toast region is now a `popover="manual"` element (top layer) that moves into the topmost open modal while one is open.
- **A plan default date in the past reads as "Plan complete".** `meta.start_date` is the creator's start; fresh workspaces now start today and pin that date with their first progress row. Workspaces that already have progress keep the old default, so nobody's day number moves.
- **axe's `label-content-name-mismatch` catches `aria-label` that replaces visible text** ("Search and commands" on a button showing "Search ⌘K", "Day 3, Fri…" on a tile showing "Fri 3"). Prefer visible text plus a `visually-hidden` suffix over `aria-label`. Multi-line SVG `<text>` concatenates without spaces, so add a trailing space per line.
- **Run the dataviz palette validator on track colours, not just WCAG pairs.** The dark track colours passed contrast but sat above the categorical lightness band; the light cyan was below the chroma floor. Retune in OKLCH, then re-run `check-contrast.mjs` (it now also checks track text on wells, where `<code>` strings sit).

## 2026-12-08

- **Ship content once, not per page.** Passing the roadmap as island props would serialise it into each of the 108 pages. A tiny Vite plugin (`virtual:roadmap` in `astro.config.mjs`) loads and validates `roadmap.yaml` through `loadRoadmap` and exposes it as one cached JS module, so a bad YAML still fails the build.
- **SSR + hydration needs a fixed clock.** Pages are pre-rendered at build time, so "today" in the HTML is the build date. The island starts from `builtAt` (a prop) and switches to the real clock after mount; otherwise React reports a hydration mismatch whenever the day changed since the build.
- **`build.format: 'file'`** emits `/plan/w3` as `plan/w3.html`, which Cloudflare serves at `/plan/w3` without a trailing-slash redirect.
- **Plain in-page anchors are not v0 routes.** Only `#/page` hashes redirect; matching `#creator` too would loop on `/about#creator`.
- **`import.meta.env` is undefined under `node --test`.** `store.ts` reads it with `?? {}` so the store helpers can be unit-tested.

## 2026-09-25

- **Read the design before choosing the stack.** The plan picked Astro Starlight before the design was available. The design turned out to be a 12-screen interactive app with no docs pages, so Starlight was dropped for a React island. Next time: get the design files first, then choose the framework.
- **Claude Design exports run on a React runtime.** `support.js` in a `.dc.html` export is the Claude Design runtime (template + a `DCLogic` component class), not app code. Port the component logic and inline styles; do not ship `support.js`.
- **Claude Design MCP needs interactive login.** `DesignSync` kept failing with "needs design-system authorization" in the desktop app session, even after `/design-login` ran elsewhere. It also targets design-system projects, not `.dc.html` designs. Fastest path: export the design files into the repo.
- **Sign-in worked but loading failed with PGRST205.** Auth was ready before the `progress` table existed. The app now names the missing migration. `supabase link` + `supabase db push` applied it, and `supabase db query --linked -f …` ran the RLS check, all without the database password (the CLI uses a temporary login role).
- **Supabase `onAuthStateChange`: do not call Supabase inside the callback.** It can deadlock. Defer with `setTimeout(…, 0)`.
- **PostgREST returns at most 1,000 rows per request by default.** `supabaseStore.load()` pages with `.range()`; keep it that way if the table grows.
- **Cloudflare Pages builds with npm 10.9.2, even on Node 24.** A lockfile written by npm 11.6.2 on Windows failed `npm ci` there ("Missing: @emnapi/core@1.11.3 from lock file"). Regenerating it with `npx npm@10.9.2 install --package-lock-only` works for both npm 10 and 11. Check with `npx npm@10.9.2 ci --dry-run` before pushing lockfile changes.
- **Stop the dev server before `npm ci` on Windows.** It holds native binaries open, and `npm ci` fails while deleting `node_modules`.
- **Edit files with the Edit tool, not `sed -i`, while the dev server runs.** On Windows the Vite watcher missed `sed -i` rewrites of `hub.css`, so the browser showed stale styles until the dev server restarted.
- **Supabase free plan allows 2 active projects per organisation.** Check free slots before creating a project for the hub.
- **Flow-style YAML (`{ a: b, c: d }`) splits on commas.** `cost: ~₹1,900` inside braces would split the value; quote such values.
