// Placeholder filling for screen copy in roadmap.yaml (`{days}`, `{event}` …).

/** Fill {key} placeholders. Unknown keys stay as they are. */
export const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
