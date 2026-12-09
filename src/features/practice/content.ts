// Practice copy that roadmap.yaml does not carry yet. Each value reads the yaml key first and falls back to
// the text here until the key lands (requested in docs/redesign/requests/practice.md). Delete a fallback once
// its key is in roadmap.yaml.
import type { Roadmap } from '../../lib/roadmap.ts';

type Extra = {
  review_intro?: string;
  mocks_intro?: string;
  quiz_intro?: string;
  mock_scorecard?: string[];
};
const extra = (data: Roadmap) => data.copy as Roadmap['copy'] & Extra;

const FALLBACK = {
  review_intro: 'Answer out loud, reveal, then grade how it went. The scheduler brings each card back just before you would forget it.',
  mocks_intro: 'Four full rehearsals near the end of the plan. Tick each one off, then score yourself so the weak spots turn into practice.',
  quiz_intro: 'One self-check per week. Missed questions join your review deck.',
  mock_scorecard: ['Communication', 'Design', 'Cost', 'Evals', 'Safety'],
};

export const copyText = (data: Roadmap, key: 'review_intro' | 'mocks_intro' | 'quiz_intro') => extra(data)[key] ?? FALLBACK[key];

export const mockDimensions = (data: Roadmap) =>
  (extra(data).mock_scorecard ?? FALLBACK.mock_scorecard).map((label) => ({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label }));
