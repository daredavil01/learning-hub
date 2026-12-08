# Learning Hub: visual identity, "Signal Grid"

## The idea

An AI architect drafts systems on a grid. The 60-day plan is a grid too: 60 cells, 8 weeks, 3 tracks.
**Signal Grid** treats the app as a blueprint. The paper is cool and quiet, ultramarine ink carries the
structure, and a single **volt highlighter** marks *now*: today, the next action, a running streak.
Each day you finish fills in a cell, so the product's main reward is also its logo.

Why it works for a daily tool:
- **It stays calm by default.** Neutral surfaces, one brand hue, and three track hues that only appear
  where they mean something. The volt colour is rationed to one element per view, so it always reads as
  "start here".
- **Progress is the decoration.** The heatmap, the rings and the segmented bar are the visuals. No stock
  illustration.
- **It has character without hurting legibility.** One expressive display face for numbers and headings,
  and a neutral workhorse face for everything you read many times a day.

### Directions considered

| Direction | Sketch | Why not |
|---|---|---|
| **A. Terminal / Lab Notebook** | Mono-first, phosphor green on near-black, ASCII rules | Strong in dark mode, harsh in light mode. All-mono text is slow to scan in long task lists. Feels like a cliché for AI topics. |
| **B. Editorial Field Guide** | Serif headlines (Fraunces), off-white paper, rust and moss | Lovely to browse, but it is close to the current "Organic" warmth, so it does not count as a new identity. Serif-heavy pages look slow in a productivity UI. |
| **C. Signal Grid** ✅ | Blueprint grid, ultramarine and volt, condensed grotesque numerals | Reads as technical and architectural, looks good in both themes, and gives the 60-day grid an obvious job as the signature. |

## Typography

All three faces are SIL OFL 1.1 and self-hosted through Fontsource (variable builds, latin subset ≈ 185 KB total):

```bash
npm i @fontsource-variable/bricolage-grotesque @fontsource-variable/geist @fontsource-variable/geist-mono
```
```ts
import '@fontsource-variable/bricolage-grotesque/standard.css'; // wght 200–800 + wdth 75–100
import '@fontsource-variable/geist';                           // wght 100–900
import '@fontsource-variable/geist-mono';                      // wght 100–900
```

| Role | Face | Settings |
|---|---|---|
| Display / headings | **Bricolage Grotesque** | 720 weight, `font-stretch: 92%`, tracking −0.02em. Day numerals and heroes use 760–780 at `font-stretch: 78–80%`, tracking −0.035 to −0.04em |
| UI + body | **Geist** | 400 / 500 / 600. UI chrome 14px, reading 16px at 1.5 |
| Data | **Geist Mono** | `tabular-nums slashed-zero` for hours, spend, ids (`d23-2`), grid labels and eyebrows (12px caps, +0.09em) |

Scale (1.2 ratio around 16): 11 · 12 · 13 · **14 (UI)** · **16 (body)** · 18 · 22 (h3) · 28 (h2) · 36 (h1) ·
clamp 40→56 (hero) · clamp 48→88 (display numerals). h4 and below switch to Geist 600, so small headings
don't get fussy.

## Colour

Each colour token is declared once as `light-dark(light, dark)`. The theme is picked by `color-scheme`:
the OS preference by default, overridden by `<html data-theme="light|dark">`. Keeping both values on one
line means there is no second palette that can drift.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--c-bg` | `#f3f4f8` | `#0a0d18` | page (cool paper / night ink) |
| `--c-surface` | `#ffffff` | `#11162a` | cards |
| `--c-surface-2` | `#f7f8fb` | `#171d35` | hover, card footers |
| `--c-sunken` | `#e8eaf1` | `#070a14` | wells, progress tracks |
| `--c-border` / `-strong` | `#d9dce7` / `#7a83a1` | `#252c48` / `#6a76a3` | hairlines / input edges (≥3:1) |
| `--c-text` | `#0c1230` | `#e9ecf7` | 18.3:1 / 15.9:1 on surface |
| `--c-text-muted` | `#454d6d` | `#aab1cc` | 8.3:1 / 8.6:1 |
| `--c-text-subtle` | `#5f6787` | `#8a92b1` | 5.6:1 / 5.8:1 (still AA) |
| `--c-brand` | `#2f45e0` | `#8796ff` | ultramarine. Links, primary, focus (light) |
| `--c-volt` | `#c8f43a` | `#d2ff4d` | **fill only**, always with `--c-on-volt #0c1230` text (14.4:1 / 15.9:1) |
| `--c-learn` | `#0a7590` | `#52cbe8` | cyan: absorb |
| `--c-build` | `#a94d00` | `#ffa850` | amber: construct |
| `--c-interview` | `#b3226a` | `#ff7ab6` | rose: perform |
| `--c-success` | `#11784a` | `#52d98d` | |
| `--c-warn` | `#925600` | `#f5c04a` | |
| `--c-danger` | `#c0292b` | `#ff8585` | |

Every role colour has a `-soft` tint for chips and badges. Track colours are used through `[data-track]`,
which sets `--track` and `--track-soft`. Checkboxes, chips, rings, bars and card stripes all read
`--track`, so a component never hard-codes a hue.

The three track hues are spread around the wheel (cyan, amber, rose) and are also far apart in lightness
from each other in dark mode, so they stay distinguishable for the common colour-vision deficiencies.
Every track mark also has a text label or legend, so meaning never depends on colour alone.

**Contrast is checked by a script, not by eye.** `node check-contrast.mjs` parses `tokens.css` and checks
53 pairs in each theme (106 checks): body text, muted and subtle text on bg/surface/surface-2, link text,
button labels, track text on its soft chip, `--c-on-track` on solid track fills (checked boxes), semantic
badges, plus 3:1 for UI boundaries (input borders, focus ring, heat cells, ring/bar fills against their
track). **All 106 pass.** The full table is in `contrast-report.txt`. The tightest pairs are the light-theme soft chips
and badges (learn 4.58, success 4.73, danger 4.75, build 4.81 :1). Darken the `-soft` text colour, not the
fill, if you retune them.

## Space, shape, depth, motion

- **Space:** 4px base: 2 · 4 · 6 · 8 · 10 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 96. Background grid pitch `--grid-unit: 24px`.
- **Radius:** crisp and drafted, not pillowy: 3 (cells, kbd) · 6 (checkbox, small) · 10 (buttons, inputs) · 14 (cards) · 22 (dialogs, hero) · pill (chips).
- **Shadow:** light theme uses soft shadows tinted with ink blue (`rgb(12 18 48 / .08–.14)`). Shadows disappear
  on a dark background, so in dark mode each level also gets a 1px inset top highlight (`white / .06`) and a deeper
  ambient shadow. The same three tokens (`--shadow-sm|md|lg`) cover both themes.
- **Focus:** `outline: 2px solid var(--c-focus)` with a 2px offset. The focus colour is ultramarine in light
  and volt in dark, so it is always the most visible thing on the page. Buttons use `--ring`, a two-layer
  box-shadow with a background-coloured gap.
- **Motion:**

| Token | ms | Easing | Use |
|---|---|---|---|
| `--dur-instant` | 80 | standard | press (1px drop), toggle |
| `--dur-fast` | 140 | standard `cubic-bezier(.2,0,0,1)` | hover, colour |
| `--dur-base` | 220 | standard / enter `(.05,.7,.1,1)` | expand, popover, checkmark (spring) |
| `--dur-slow` | 360 | enter / exit `(.3,0,.8,.15)` | dialog, route change |
| `--dur-reward` | 640 | `--ease-spring (.34,1.56,.64,1)` | a heat cell lighting up, ring filling |

  Springy motion is used only for reward moments (finishing a task). `prefers-reduced-motion` drops all
  durations to 0.01ms, makes the spring linear, and stops animations after one iteration. State still
  changes; it just doesn't animate.

## Iconography

Use **Lucide** (ISC licence) at a 24 grid with 1.75 stroke, round caps and joins, rendered at 16px in buttons
and 20px in navigation. Icons always sit next to a text label, except icon-only buttons, which need an
`aria-label`. Filled glyphs are used only for *play* and *more* (dots). Track identity uses a 7px square
"cell" dot, not an icon, which echoes the grid.

## Signature motif: the grid

1. **The 60-day grid** (`.daygrid` / `.day`): 7 rows (Mon–Sun) by 9 columns, filled column by column like a
   contribution graph. Cell states:
   - 5-step heat ramp `--c-heat-0…4`: one hue that changes only in lightness, so it still reads in greyscale
   - `future`: outlined, empty
   - `missed`: diagonal hatch, so a missed day is not just a colour
   - `today`: volt fill with an ink ring
   - `data-checkpoint`: a circle, marking the end of each week

   It appears as the hero art, on the Progress screen, and in small form inside the logo.
2. **Blueprint paper** (`.bg-grid`): a 24px hairline grid for large, calm surfaces (the hero, empty states,
   sign-in). It can also be faded in with a mask behind a card header, as on the Today card. Never put it
   behind dense text.
3. **Fig. labels:** mono caps captions such as `FIG. 1 — 60 DAYS · 8 WEEKS` to annotate visuals, like a technical drawing.

## Logo

`logo.svg` and `favicon.svg` use a 3×3 grid of cells on an ultramarine tile. Lit white cells climb as a
staircase from bottom-left to top-right, ending on one volt cell: steady progress up to today. The four dim
cells are the days still ahead. The mark is drawn by hand from rects (no fonts), and the favicon is 803 bytes.
It still reads at 16px because the cells are 12/64 of the tile, with 4/64 gaps.

The wordmark in `logo.svg` is "Learning Hub" in Bricolage Grotesque 700, outlined to paths with
opentype.js, so it has no font dependency. Its fill switches to `#e9ecf7` under
`prefers-color-scheme: dark`. When it is inlined in the app (for example the header `LogoMark`), use
`fill="currentColor"` so it follows `data-theme`.

## Data viz

- **Progress ring:** `<svg class="ring" viewBox="0 0 36 36" style="--value:.62">` with r = 15.9155, so the
  circumference is 100 and `--value` maps 0…1 straight onto `stroke-dasharray`. Stroke 3.2 (4 at 44px),
  round cap, track in `--c-sunken`, value in `--track`. The number goes in the middle in Geist Mono.
- **Bars:** 3px radius, 2px gap between stacked segments, stacked in the order learn, build, interview.
  Future weeks are dashed outline placeholders. A target line is a 1.5px dashed `--c-text-subtle` with a
  mono label. Gridlines use `--c-chart-grid` and axis labels use `--c-chart-axis` (11px mono).
- **Linear progress:** 8px pill. `.progress-segmented` cuts it into 8 week segments.
- **Numbers:** always mono with tabular figures. Big KPI numbers are Geist Mono 600 at 28px with −0.03em tracking.
- **Colour rule:** categorical data uses only the three track hues. Magnitude (time, completion) uses only
  the single-hue heat ramp. Volt is never used in a chart except for "today".

## Files

- `tokens.css`: drop-in tokens and base styles (body, headings, links, focus, `.btn` primary, secondary,
  ghost, signal and danger, `.input`, `.select`, `.textarea`, `.check`, `.card`, `.chip`, `.badge`,
  `.progress`, `progress.meter`, `.ring`, `.daygrid`/`.day`, `.bg-grid`, `.eyebrow`, `.num`)
- `check-contrast.mjs` and `contrast-report.txt`
- `logo.svg`, `favicon.svg`
- `specimen.html` (+ `fonts/`), `specimen-light.png`, `specimen-dark.png`

## Adoption notes for the repo

- Replace `src/styles/organic.css` with `tokens.css` and port the classes in `hub.css` onto the new tokens
  (`--color-*` → `--c-*`). Swap the Google Fonts loading in `index.astro` for the three Fontsource imports.
- CLAUDE.md requires `public/logo.svg`, `public/favicon.svg` and `LogoMark` in `ui.tsx` to change together.
  The mark is the same 9 rects plus the tile in all three.
- Theme toggle: set `document.documentElement.dataset.theme` to `light` or `dark`, or remove it to follow
  the system, and persist the choice in `localStorage`. Add an inline `<head>` script to avoid a flash of
  the wrong theme.
- Browser support: `light-dark()` works in Chrome 123+, Safari 17.5+ and Firefox 120+ (all from 2024).
