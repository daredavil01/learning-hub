// Shareable progress card: a pure SVG string (1200×630) the browser rasterises to PNG via <canvas>.

export type ShareData = {
  appName: string; site: string; name?: string; theme: 'light' | 'dark';
  day: number; days: number; week: string;
  pct: number; hours: { learn: number; build: number; interview: number }; hoursTarget: number;
  streak: number; best: number; checkpoints: [number, number]; mastered: [number, number];
  grid: ('done' | 'part' | 'none' | 'rest' | 'future')[]; // one per plan day
  fontCss?: string; // @font-face rules with data: URLs, so the PNG has the real fonts
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PAL = {
  light: { bg: '#FBF7F0', ink: '#2B2620', mute: '#6E655A', none: '#E9E1D3', part: '#E8B58C', done: '#C8612E', rest: '#B9C7B0', future: '#F2ECE2', learn: '#C8612E', build: '#5E7F5A', interview: '#7A5C9E' },
  dark: { bg: '#1E1B17', ink: '#F3EDE4', mute: '#A89E90', none: '#3A342D', part: '#9A5A33', done: '#E07A43', rest: '#4F6150', future: '#2A2621', learn: '#E07A43', build: '#86A77F', interview: '#A889C9' },
};

export function shareSvg(x: ShareData): string {
  const c = PAL[x.theme];
  const W = 1200, H = 630;
  const stat = (i: number, big: string, label: string) =>
    `<g transform="translate(${64 + i * 200},300)"><text class="n" y="0">${esc(big)}</text><text class="l" y="32">${esc(label)}</text></g>`;
  const total = Math.max(1, x.hours.learn + x.hours.build + x.hours.interview);
  let bx = 64;
  const bars = (['learn', 'build', 'interview'] as const).map((k) => {
    const w = Math.round((x.hours[k] / Math.max(total, x.hoursTarget)) * 760);
    const r = `<rect x="${bx}" y="392" width="${w}" height="14" rx="7" fill="${c[k]}"/>`;
    bx += w;
    return r;
  }).join('');
  const cols = 10, cell = 26, gap = 6, gx = W - 64 - cols * (cell + gap) + gap, gy = 120;
  const grid = x.grid.map((s, i) =>
    `<rect x="${gx + (i % cols) * (cell + gap)}" y="${gy + Math.floor(i / cols) * (cell + gap)}" width="${cell}" height="${cell}" rx="6" fill="${c[s]}"${i + 1 === x.day ? ` stroke="${c.ink}" stroke-width="2"` : ''}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>${x.fontCss ?? ''} text{font-family:Figtree,system-ui,sans-serif;fill:${c.ink}} .h{font-family:Caprasimo,Georgia,serif;font-size:64px} .s{font-size:26px;fill:${c.mute}} .n{font-size:44px;font-weight:700} .l{font-size:18px;fill:${c.mute}} .f{font-size:20px;fill:${c.mute}}</style>
<rect width="${W}" height="${H}" fill="${c.bg}"/>
<text class="f" x="64" y="72">${esc(x.appName)}${x.name ? ` · ${esc(x.name)}` : ''}</text>
<text class="h" x="64" y="170">Day ${x.day} of ${x.days}</text>
<text class="s" x="64" y="216">${esc(x.week)}</text>
${stat(0, `${Math.round(x.pct)}%`, 'plan done')}${stat(1, `${Math.round(total)} h`, `of ${x.hoursTarget} h`)}${stat(2, `${x.streak}`, `day streak · best ${x.best}`)}
${stat(3, `${x.checkpoints[0]}/${x.checkpoints[1]}`, 'checkpoints')}
<rect x="64" y="392" width="760" height="14" rx="7" fill="${c.none}"/>${bars}
<text class="l" x="64" y="440">Learn ${Math.round(x.hours.learn)} h · Build ${Math.round(x.hours.build)} h · Interview ${Math.round(x.hours.interview)} h · ${x.mastered[0]}/${x.mastered[1]} concepts mastered</text>
${grid}
<text class="f" x="64" y="${H - 48}">${esc(x.site)}</text>
</svg>`;
}
