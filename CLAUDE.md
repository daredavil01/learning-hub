# CLAUDE.md

Learning Hub: a public, forkable tracker for the AI Architect 60-day plan, served at learn.sankettambare.in. The app name comes from `meta.name` in `data/roadmap.yaml`.

- Source plan: `AI Architect 60-Day Plan — Consolidated.md`
- Implementation plan and future features: `docs/plan.md`
- Design reference (Claude Design export, not shipped): `design-files/AI Architect Hub.dc.html`. `support.js` there is the Claude Design runtime, not app code.

## Stack

- Astro 7 static site, one React 19 island on every page. Each URL is a real page in `src/pages/**` rendering `src/layouts/Base.astro` → `<App client:load route>` (`src/app/App.tsx`); public pages are pre-rendered in public mode. Redesign decisions: `docs/redesign/spec.md`; foundation API and feature ownership: `docs/redesign/handoff.md`.
- `src/app/`: shell, client router (`router.tsx`, pure part in `src/lib/router.ts`), hub context (`hub.tsx`, `useHub()`), palette, capture, settings, auth. Route → screen map: `src/app/routes.tsx` (imports only `src/features/*/index.ts`).
- `src/features/{landing,today,plan,practice,progress,about}/`: each owns its screens, `actions.ts` (palette commands) and `styles.css`.
- `src/ui/`: shared primitives (Icon, Button, Card, Chip, Checkbox, ProgressBar/Ring, Dialog/Sheet, Tabs, EmptyState, Toast, DayGrid, Kbd, NoteBox, PageHeader, LogoMark).
- Content: `data/roadmap.yaml`, validated by Zod in `src/lib/roadmap.ts` at build time and served to the app as `virtual:roadmap` (Vite plugin in `astro.config.mjs`). A bad entry fails `npm test` and `npm run build`.
- Plan logic (phases, dates, daily task blocks from `blocks` in the YAML, optional race): `src/lib/plan.ts`. Other pure modules in `src/lib/` (srs, activity, quiz, fuzzy, conceptmap, milestones, share, catchup, capture, router, text), each with a `*.test.ts` run by `node --test`. Feature-local pure modules may keep a `*.test.ts` next to them (`src/features/**/*.test.ts` also runs).
- Per-user progress: `src/lib/store.ts`. Supabase (email + password auth) when signed in, `localStorage` in demo mode. Both use a flat map `kind:item_id → JSON value`. Table and RLS: `supabase/migrations/`. RLS check: `supabase/tests/rls_check.sql`.
- Logo: `public/logo.svg` (mark + wordmark), `public/favicon.svg` and `LogoMark` in `src/ui/LogoMark.tsx` share one drawing (3×3 day cells); change all three together. The wordmark text is Bricolage Grotesque outlined to paths, so re-outline it to change the words.
- Styling: `src/styles/tokens.css` (Signal Grid tokens; retune there) + `src/styles/app.css` (shell and primitives) + one `styles.css` per feature. Fonts via Fontsource. Theme: `data-theme` on `<html>` (light/dark; absent = system), set before paint.
- Hosting: Cloudflare git integration, static `dist/`. CI: `.github/workflows/ci.yml` (test + build), `links.yml` (lychee).

## Commands

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # src/lib + src/features tests, roadmap.yaml schema
npm run build
```

Env vars (optional; without them only demo mode is offered): `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env`. See `.env.example`. Only the publishable key belongs there.

## Conventions

- `data/roadmap.yaml` is the only source of plan content. Screens read it; never hard-code plan data in components.
- `id`s in `roadmap.yaml` never change once published: saved progress references them without a foreign key. Task ids are `d{day}-{index}` from `plan.ts`.
- Personal progress never goes in git.
- New kinds of progress: add the kind to the `Kind` type in `store.ts` **and** to the check constraint in a new migration.
- Every Supabase table gets RLS with `auth.uid() = user_id`; extend `rls_check.sql` for it.
- Writes go through `useHub().actions`: optimistic, revert on failure (notes and retros do not revert). Toggles store `{ at: ISO }`; readers (`isDone`) accept legacy `true` and treat `{ skipped }` / `{ reading }` as not done. Hours and spend are append-only entries.
- Start date: saved `setting:start_date`, else today for a fresh workspace (pinned on its first progress row), else `meta.start_date` (public pages, workspaces with older progress). Never rewrite saved start dates.
- Colours: retune tracks in `tokens.css`, then run `node docs/redesign/assets/check-contrast.mjs` (and keep `SHARE_PALETTE` in `src/lib/share.ts` in step).
- No plan text in components: screen copy lives in `copy` in `roadmap.yaml` (landing, onboarding, about, today, practice intros …); fill `{placeholders}` with `fill()` from `src/lib/text.ts`.
- Never copy content from non-commercially licensed repos (`license: link-only`). Link only.
- Code is MIT, notes are CC BY 4.0.

## Docs to keep current

With every change:

1. Add an entry to `docs/changelog.md` under `[Unreleased]`.
2. Add anything surprising or costly to `docs/lessons.md` (date, what happened, what to do next time).
3. Update `docs/plan.md` when scope or decisions change.
