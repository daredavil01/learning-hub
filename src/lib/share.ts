// Shareable progress card: a pure SVG string (1200×630, the link-preview ratio) that the browser rasterises
// to PNG through <canvas>. Signal Grid colours are written out as hex (an SVG drawn into <img> cannot read
// CSS variables); keep them in step with src/styles/tokens.css. Never includes notes, spend or retro text.

export type ShareCell = { level: 0 | 1 | 2 | 3 | 4; state?: 'future' | 'rest' | 'missed' | 'today'; checkpoint?: boolean };
export type ShareData = {
  appName: string; site: string; name?: string; theme: 'light' | 'dark';
  day: number; days: number; week: string; // week: "Week 3 · RAG core"
  pct: number; // 0–100, blocks done
  hours: { learn: number; build: number; interview: number }; hoursTarget: number;
  streak: number; best: number; checkpoints: [number, number]; mastered: [number, number];
  grid: ShareCell[]; // one per plan day, day 1 first
  startDow?: number; // Mon = 0 … Sun = 6: blank cells before day 1, as in <DayGrid>
  fontCss?: string; // @font-face rules with data: URLs, so the PNG has the real fonts
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// From tokens.css (light-dark pairs).
export const SHARE_PALETTE = {
  light: {
    bg: '#f3f4f8', surface: '#ffffff', grid: '#e2e5ee', border: '#d9dce7', text: '#0c1230', muted: '#454d6d', subtle: '#5f6787',
    brand: '#2f45e0', volt: '#c8f43a', onVolt: '#0c1230', sunken: '#e8eaf1',
    learn: '#00759a', build: '#a94d00', interview: '#b3226a',
    heat: ['#e8eaf1', '#c7cefb', '#8e9cf5', '#4c60e6', '#2232c0'],
  },
  dark: {
    bg: '#0a0d18', surface: '#11162a', grid: '#161c33', border: '#252c48', text: '#e9ecf7', muted: '#aab1cc', subtle: '#8a92b1',
    brand: '#8796ff', volt: '#d2ff4d', onVolt: '#0c1230', sunken: '#070a14',
    learn: '#22add0', build: '#dd8420', interview: '#eb69a2',
    heat: ['#161c33', '#26306c', '#3b4db2', '#6577f0', '#aab4ff'],
  },
} as const;

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export function shareSvg(x: ShareData): string {
  const c = SHARE_PALETTE[x.theme];
  const W = 1200, H = 630, M = 64;

  // Logo mark: 3×3 cells climbing to one volt cell (same drawing as public/favicon.svg).
  const mark = (() => {
    const lit = [[0, 2], [1, 2], [1, 1], [2, 1]], dim = [[0, 0], [1, 0], [0, 1], [2, 2]];
    const cell = (cx: number, cy: number, fill: string, op = 1) =>
      `<rect x="${10 + cx * 16}" y="${10 + cy * 16}" width="12" height="12" rx="3" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ''}/>`;
    return `<g transform="translate(${M},${M - 20}) scale(0.75)"><rect width="64" height="64" rx="16" fill="#2f45e0"/>${dim.map(([a, b]) => cell(a, b, '#fff', 0.22)).join('')}${lit.map(([a, b]) => cell(a, b, '#fff')).join('')}${cell(2, 0, '#c8f43a')}</g>`;
  })();

  // Stats row.
  const total = x.hours.learn + x.hours.build + x.hours.interview;
  const stats: [string, string][] = [
    [`${Math.round(x.pct)}%`, 'of blocks done'],
    [`${fmt(total)} h`, `of ${x.hoursTarget} h planned`],
    [`${x.streak}`, `day streak · best ${x.best}`],
    [`${x.checkpoints[0]}/${x.checkpoints[1]}`, 'checkpoints'],
  ];
  const statsSvg = stats.map(([v, l], i) =>
    `<g transform="translate(${M + i * 168},372)"><text class="n" y="0">${esc(v)}</text><text class="l" y="30">${esc(l)}</text></g>`).join('');

  // Hours: stacked bar (learn, build, interview) against the plan total, 2px surface gaps between segments.
  const barW = 620, barY = 456, barH = 14;
  const scale = barW / Math.max(total, x.hoursTarget, 1);
  let bx = M;
  const segs = (['learn', 'build', 'interview'] as const).filter((k) => x.hours[k] > 0).map((k, i, all) => {
    const w = Math.max(2, x.hours[k] * scale - (i < all.length - 1 ? 2 : 0));
    const r = `<rect x="${bx.toFixed(1)}" y="${barY}" width="${w.toFixed(1)}" height="${barH}" fill="${c[k]}"/>`;
    bx += w + 2;
    return r;
  }).join('');
  const legend = (['learn', 'build', 'interview'] as const).map((k, i) =>
    `<g transform="translate(${M + i * 190},${barY + 46})"><rect y="-11" width="12" height="12" rx="3" fill="${c[k]}"/><text class="l" x="20" y="0">${k[0].toUpperCase() + k.slice(1)} ${fmt(x.hours[k])} h</text></g>`).join('');

  // The 60-day grid: 7 rows (Mon–Sun), one column per calendar week, like <DayGrid>.
  const pad = x.startDow ?? 0;
  const cell = 32, gap = 7, cols = Math.ceil((pad + x.grid.length) / 7);
  const gw = cols * cell + (cols - 1) * gap;
  const gx = W - M - gw, gy = 150;
  const cells = x.grid.map((s, i) => {
    const p = pad + i, cx = gx + Math.floor(p / 7) * (cell + gap), cy = gy + (p % 7) * (cell + gap);
    const rx = s.checkpoint ? cell / 2 : 5;
    const base = `x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="${rx}"`;
    if (s.state === 'today') return `<rect x="${cx - 4}" y="${cy - 4}" width="${cell + 8}" height="${cell + 8}" rx="${rx + 3}" fill="none" stroke="${c.text}" stroke-width="2"/><rect ${base} fill="${c.volt}"/>`;
    if (s.state === 'future') return `<rect x="${cx + 0.5}" y="${cy + 0.5}" width="${cell - 1}" height="${cell - 1}" rx="${rx}" fill="none" stroke="${c.border}"/>`;
    if (s.state === 'rest') return `<rect ${base} fill="none" stroke="${c.border}"/><circle cx="${cx + cell / 2}" cy="${cy + cell / 2}" r="4" fill="${c.subtle}"/>`;
    if (s.state === 'missed') return `<rect ${base} fill="url(#hatch)" stroke="${c.border}"/>`;
    return `<rect ${base} fill="${c.heat[s.level]}"/>`;
  }).join('');
  const dow = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) =>
    `<text class="m" x="${gx - 14}" y="${gy + i * (cell + gap) + cell / 2 + 5}" text-anchor="end">${d}</text>`).join('');
  const ky = gy + 7 * (cell + gap) + 14, r0 = W - M - 44 - 5 * 18;
  const ramp = c.heat.map((h, i) => `<rect x="${r0 + i * 18}" y="${ky}" width="14" height="14" rx="3" fill="${h}"/>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
<pattern id="bp" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="${c.grid}" stroke-width="1"/></pattern>
<pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.5" height="6" fill="${c.heat[0]}"/></pattern>
<linearGradient id="fade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.bg}" stop-opacity="0"/><stop offset=".7" stop-color="${c.bg}" stop-opacity="1"/></linearGradient>
<clipPath id="barclip"><rect x="${M}" y="${barY}" width="${barW}" height="${barH}" rx="4"/></clipPath>
</defs>
<style>${x.fontCss ?? ''}
text{font-family:'Geist Variable',Geist,system-ui,sans-serif;fill:${c.text}}
.d{font-family:'Bricolage Grotesque Variable','Bricolage Grotesque',Georgia,serif;font-weight:720;letter-spacing:-0.035em}
.e,.m{font-family:'Geist Mono Variable','Geist Mono',ui-monospace,monospace}
.e{font-size:15px;letter-spacing:.09em;fill:${c.subtle};font-weight:500}
.m{font-size:13px;fill:${c.subtle};font-weight:500}
.n{font-size:42px;font-weight:650;letter-spacing:-0.03em;font-variant-numeric:tabular-nums}
.l{font-size:17px;fill:${c.muted}}
.a{font-size:24px;font-weight:600}
.w{font-size:26px;fill:${c.muted};font-weight:500}
</style>
<rect width="${W}" height="${H}" fill="${c.bg}"/>
<rect width="${W}" height="${H}" fill="url(#bp)"/>
<rect width="${W}" height="${H}" fill="url(#fade)"/>
${mark}
<text class="a" x="${M + 62}" y="${M + 10}">${esc(x.appName)}</text>
${x.name ? `<text class="l" x="${M + 62}" y="${M + 36}">${esc(x.name)}</text>` : ''}
<text class="e" x="${W - M}" y="${M + 6}" text-anchor="end">FIG. 1 — ${x.days} DAYS · 3 TRACKS</text>
<text class="d" x="${M - 4}" y="246" font-size="112">Day ${x.day}<tspan font-size="44" fill="${c.muted}" dx="18" letter-spacing="-0.01em">of ${x.days}</tspan></text>
<text class="w" x="${M}" y="294">${esc(x.week)}</text>
${statsSvg}
<rect x="${M}" y="${barY}" width="${barW}" height="${barH}" rx="4" fill="${c.sunken}"/>
<g clip-path="url(#barclip)">${segs}</g>
${legend}
${dow}
${cells}
<text class="m" x="${gx}" y="${ky + 12}">1 SQUARE = 1 DAY</text><text class="m" x="${r0 - 8}" y="${ky + 12}" text-anchor="end">LESS</text>${ramp}<text class="m" x="${W - M}" y="${ky + 12}" text-anchor="end">MORE</text>
<text class="m" x="${M}" y="${H - 44}">${esc(x.site.toUpperCase())}</text>
<text class="m" x="${W - M}" y="${H - 44}" text-anchor="end">${x.mastered[0]}/${x.mastered[1]} CARDS MASTERED</text>
</svg>`;
}
