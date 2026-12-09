// "Share your progress": the 1200×630 card from src/lib/share.ts, previewed inline, exported as PNG.
// SVG → <img> → <canvas> (2×) → PNG. An SVG drawn through <img> cannot fetch web fonts, so the three
// Fontsource files are fetched once (same origin) and inlined as data: URLs in @font-face rules.
import { useEffect, useMemo, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Button, Dialog } from '../../ui/index.ts';
import { shareSvg, type ShareData } from '../../lib/share.ts';
import type { ProgressModel } from './model.ts';
import bricolageUrl from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2?url';
import geistUrl from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url';
import geistMonoUrl from '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2?url';

let fontCssPromise: Promise<string> | null = null;
function fontCss(): Promise<string> {
  const face = async (family: string, url: string, weight: string) => {
    const buf = await (await fetch(url)).arrayBuffer();
    let bin = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2');font-weight:${weight};font-style:normal}`;
  };
  fontCssPromise ??= Promise.all([
    face('Bricolage Grotesque Variable', bricolageUrl, '200 800'),
    face('Geist Variable', geistUrl, '100 900'),
    face('Geist Mono Variable', geistMonoUrl, '100 900'),
  ]).then((r) => r.join('')).catch(() => { fontCssPromise = null; return ''; }); // fallback stack still reads
  return fontCssPromise;
}

async function toPng(svg: string, scale = 2): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    await new Promise((r) => requestAnimationFrame(r));
    const canvas = document.createElement('canvas');
    canvas.width = 1200 * scale;
    canvas.height = 630 * scale;
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

const resolvedTheme = (t: 'light' | 'dark' | 'system'): 'light' | 'dark' =>
  t !== 'system' ? t : typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export function shareDataFrom(hub: ReturnType<typeof useHub>, m: ProgressModel, theme: 'light' | 'dark', withName: boolean): ShareData {
  const { data, plan } = hub;
  const day = m.status === 'after' ? m.days : m.status === 'before' ? 1 : m.today;
  const ph = plan.phaseOf(day);
  const mastered = m.snapshot.mastered;
  const conceptCount = data.questions.length + (data.concepts?.nodes.length ?? 0);
  return {
    appName: data.meta.name, site: typeof location !== 'undefined' ? location.host : new URL(data.meta.repo).host,
    name: withName && hub.settings.displayName ? hub.settings.displayName : undefined, theme,
    day, days: m.days, week: plan.label(ph), pct: m.pct * 100, hours: m.byTrack, hoursTarget: m.targetTotal,
    streak: m.streak.current, best: m.streak.best, checkpoints: [m.cpDone, m.checkpoints.length], mastered: [mastered, conceptCount],
    grid: m.shareCells, startDow: plan.dowOf(1),
  };
}

export function ShareDialog({ open, onClose, model, sample }: { open: boolean; onClose: () => void; model: ProgressModel; sample?: boolean }) {
  const hub = useHub();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [withName, setWithName] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (open) setTheme(resolvedTheme(hub.theme)); }, [open]);
  const input = useMemo(() => shareDataFrom(hub, model, theme, withName), [hub, model, theme, withName]);
  const preview = useMemo(() => shareSvg(input), [input]);
  const file = `${hub.data.meta.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-day-${input.day}.png`;
  const canCopy = typeof window !== 'undefined' && 'ClipboardItem' in window && !!navigator.clipboard?.write;

  const png = async () => toPng(shareSvg({ ...input, fontCss: await fontCss() }));
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    try { await fn(); } catch (e) {
      if ((e as Error)?.name !== 'AbortError') { console.error(e); hub.actions.toast("Couldn't make the image. Try Download instead.", { tone: 'error' }); }
    } finally { setBusy(null); }
  };
  const download = () => run('download', async () => {
    const url = URL.createObjectURL(await png());
    const a = Object.assign(document.createElement('a'), { href: url, download: file });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    hub.actions.toast(`Saved ${file}`, { tone: 'success' });
  });
  const copy = () => run('copy', async () => {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]);
    hub.actions.toast('Image copied. Paste it anywhere.', { tone: 'success' });
  });
  const nativeShare = () => run('share', async () => {
    const f = new File([await png()], file, { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: hub.data.meta.title });
    else throw new Error('share unavailable');
  });
  const canNativeShare = typeof navigator !== 'undefined' && 'canShare' in navigator && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent);

  return (
    <Dialog open={open} onClose={onClose} size="lg" title="Share your progress"
      description={sample ? 'This is the sample card. Start your own run to share yours.' : 'A picture of your run: no notes, spend or reflections, ever.'}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Close</Button>
        {canNativeShare && <Button icon="share" onClick={nativeShare} disabled={!!busy}>Share…</Button>}
        {canCopy && <Button icon="copy" onClick={copy} disabled={!!busy}>{busy === 'copy' ? 'Copying…' : 'Copy image'}</Button>}
        <Button variant="primary" icon="download" onClick={download} disabled={!!busy}>{busy === 'download' ? 'Making PNG…' : 'Download PNG'}</Button>
      </>}>
      <div className="prog-share">
        <div className="prog-share-preview" role="img" aria-label={`Progress card: day ${input.day} of ${input.days}, ${Math.round(input.pct)}% of blocks, ${Math.round(model.hoursTotal)} hours, ${input.streak}-day streak, ${input.checkpoints[0]} of ${input.checkpoints[1]} checkpoints`}
          dangerouslySetInnerHTML={{ __html: preview }} />
        <div className="prog-share-opts">
          <fieldset className="segmented">
            <legend className="label">Card colours</legend>
            <div className="segmented-row">
              {(['light', 'dark'] as const).map((t) => (
                <label key={t} className="segmented-opt">
                  <input type="radio" name="share-theme" value={t} checked={theme === t} onChange={() => setTheme(t)} />
                  <span>{t === 'light' ? 'Light' : 'Dark'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="switch">
            <input type="checkbox" checked={withName} disabled={!hub.settings.displayName} onChange={(e) => setWithName(e.target.checked)} />
            <span>
              Show my name
              <span className="hint prog-block">{hub.settings.displayName ? hub.settings.displayName : 'Add a display name in Settings first.'}</span>
            </span>
          </label>
        </div>
      </div>
    </Dialog>
  );
}
