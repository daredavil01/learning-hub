// Quick-capture parser: one line of text → what to save. Pure, so the preview chip and the save agree.
//   45m build · 1.5h learn · 90 min interview · +30m learn notes…  → hours entry
//   $2.40 openai embeddings run                                     → spend entry
//   stuck: lychee rate limits                                       → log line tagged Stuck
//   anything else                                                   → log line on the current day

export type Track = 'learn' | 'build' | 'interview';
export type Capture =
  | { kind: 'empty' }
  | { kind: 'hours'; track: Track; minutes: number; note: string }
  | { kind: 'spend'; amount: number; provider: string; note: string }
  | { kind: 'stuck'; text: string }
  | { kind: 'note'; text: string };

const TRACKS: Record<string, Track> = {
  learn: 'learn', l: 'learn', learning: 'learn', read: 'learn',
  build: 'build', b: 'build', building: 'build', code: 'build',
  interview: 'interview', i: 'interview', int: 'interview', dsa: 'interview', mock: 'interview',
};

const HOURS = /^\+?\s*(\d+(?:[.,]\d+)?)\s*(m|min|mins|minutes?|h|hr|hrs|hours?)\s+([a-z]+)\b\s*(.*)$/i;
const SPEND = /^\$\s*(\d+(?:[.,]\d{1,2})?)\b\s*(.*)$/;
const STUCK = /^stuck\s*[:\-–]\s*(.+)$/i;

const num = (s: string) => Number(s.replace(',', '.'));

/** Parse one capture line. `providers` (from roadmap `copy.budget_providers`) are matched case-insensitively by prefix. */
export function parseCapture(input: string, providers: readonly string[] = []): Capture {
  const line = input.trim();
  if (!line) return { kind: 'empty' };

  const h = line.match(HOURS);
  if (h && TRACKS[h[3].toLowerCase()]) {
    const n = num(h[1]);
    const minutes = Math.round(h[2].toLowerCase().startsWith('h') ? n * 60 : n);
    if (minutes >= 1 && minutes <= 24 * 60) return { kind: 'hours', track: TRACKS[h[3].toLowerCase()], minutes, note: h[4].trim() };
  }

  const s = line.match(SPEND);
  if (s) {
    const amount = Math.round(num(s[1]) * 100) / 100;
    if (amount > 0 && amount < 10_000) {
      const [first = '', ...rest] = s[2].trim().split(/\s+/);
      const match = first && providers.find((p) => p.toLowerCase().startsWith(first.toLowerCase()) && first.length >= 2);
      const other = providers.find((p) => p.toLowerCase() === 'other') ?? 'Other';
      return match
        ? { kind: 'spend', amount, provider: match, note: rest.join(' ') }
        : { kind: 'spend', amount, provider: other, note: s[2].trim() };
    }
  }

  const st = line.match(STUCK);
  if (st) return { kind: 'stuck', text: st[1].trim() };

  return { kind: 'note', text: line };
}

const TRACK_LABEL: Record<Track, string> = { learn: 'Learn', build: 'Build', interview: 'Interview' };
const fmtMinutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

/** The preview chip text, e.g. "Log 45 min · Build" or "Day 17 log · Stuck". */
export function describeCapture(c: Capture, day: number): string {
  switch (c.kind) {
    case 'empty': return `Type a note for day ${day}, or 45m build, $2 openai, stuck: …`;
    case 'hours': return `Log ${fmtMinutes(c.minutes)} · ${TRACK_LABEL[c.track]}${c.note ? ` · “${c.note}”` : ''}`;
    case 'spend': return `Spend $${c.amount.toFixed(2)} · ${c.provider}${c.note ? ` · “${c.note}”` : ''}`;
    case 'stuck': return `Day ${day} log · Stuck`;
    case 'note': return `Day ${day} log`;
  }
}

/** Append a line to an existing note (blank-line separated when the note already has text). */
export function appendLine(note: string, line: string): string {
  const base = note.replace(/\s+$/, '');
  return base ? `${base}\n${line}` : line;
}

/** The log line a capture adds to the day's note (stuck lines are tagged so the weekly review can find them). */
export const noteLine = (c: Extract<Capture, { kind: 'note' | 'stuck' }>) => (c.kind === 'stuck' ? `Stuck: ${c.text}` : c.text);
