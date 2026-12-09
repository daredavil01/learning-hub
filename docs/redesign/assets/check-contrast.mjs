// Contrast check for tokens.css: parses light-dark(light, dark) pairs and checks WCAG 2.x ratios.
// Usage: node docs/redesign/assets/check-contrast.mjs [path/to/tokens.css]  (default: src/styles/tokens.css)
import { readFileSync } from 'node:fs';
const css = readFileSync(process.argv[2] ?? new URL('../../../src/styles/tokens.css', import.meta.url), 'utf8');
const tok = { light: {}, dark: {} };
for (const m of css.matchAll(/--(c-[\w-]+):\s*light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)/gi)) {
  tok.light[m[1]] = m[2]; tok.dark[m[1]] = m[3];
}
for (const m of css.matchAll(/--(c-[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)) { tok.light[m[1]] = m[2]; tok.dark[m[1]] = m[2]; }
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// [foreground, background, minimum, note]
const T = 4.5, UI = 3;
const pairs = [
  ['c-text', 'c-bg', T], ['c-text', 'c-surface', T], ['c-text', 'c-surface-2', T], ['c-text', 'c-sunken', T],
  ['c-text-muted', 'c-bg', T], ['c-text-muted', 'c-surface', T], ['c-text-muted', 'c-sunken', T],
  ['c-text-subtle', 'c-bg', T], ['c-text-subtle', 'c-surface', T], ['c-text-subtle', 'c-surface-2', T],
  ['c-brand', 'c-bg', T, 'links'], ['c-brand', 'c-surface', T, 'links'], ['c-brand-strong', 'c-brand-soft', T, 'info badge'],
  ['c-on-brand', 'c-brand', T, 'primary button'], ['c-on-brand', 'c-brand-strong', T, 'primary hover'],
  ['c-on-volt', 'c-volt', T, 'signal button'], ['c-volt-text', 'c-surface', T], ['c-volt-text', 'c-bg', T],
  ...['learn', 'build', 'interview'].flatMap((t) => [
    [`c-${t}`, 'c-surface', T, 'track text'], [`c-${t}`, 'c-bg', T], [`c-${t}`, 'c-sunken', T, 'code / well text'], [`c-${t}`, `c-${t}-soft`, T, 'chip'],
    ['c-on-track', `c-${t}`, T, 'checked / pressed chip'],
  ]),
  ...['success', 'warn', 'danger'].flatMap((s) => [
    [`c-${s}`, 'c-surface', T], [`c-${s}`, 'c-bg', T], [`c-${s}`, `c-${s}-soft`, T, 'badge'],
  ]),
  ['c-text-inverse', 'c-danger', T, 'danger button'],
  ['c-border-strong', 'c-surface', UI, 'input/checkbox edge'], ['c-border-strong', 'c-bg', UI],
  ['c-focus', 'c-bg', UI, 'focus ring'], ['c-focus', 'c-surface', UI],
  ['c-heat-3', 'c-surface', UI, 'heat ramp vs card'], ['c-heat-4', 'c-surface', UI],
  ['c-learn', 'c-surface', UI, 'ring/bar fill'], ['c-build', 'c-sunken', UI, 'bar fill vs track'],
  ['c-interview', 'c-sunken', UI], ['c-learn', 'c-sunken', UI], ['c-brand', 'c-sunken', UI],
  ['c-volt', 'c-heat-0', 1.0, 'today cell (identified by ring, not colour)'], ['c-text', 'c-bg', UI, 'today ring'],
];
let fails = 0; const rows = [];
for (const mode of ['light', 'dark']) for (const [f, b, min, note = ''] of pairs) {
  const fg = tok[mode][f], bg = tok[mode][b];
  if (!fg || !bg) { console.error('missing', mode, f, b); fails++; continue; }
  const r = ratio(fg, bg); const ok = r >= min; if (!ok) fails++;
  rows.push(`${ok ? 'PASS' : 'FAIL'}  ${mode.padEnd(5)}  ${r.toFixed(2).padStart(5)}:1  (min ${min})  --${f} on --${b}  ${fg}/${bg}  ${note}`);
}
console.log(rows.join('\n'));
console.log(fails ? `\n${fails} failing pair(s)` : `\nAll ${rows.length} pairs pass.`);
process.exit(fails ? 1 : 0);
