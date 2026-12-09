// Practice copy helpers over roadmap.yaml `copy`.
import type { Roadmap } from '../../lib/roadmap.ts';

export const copyText = (data: Roadmap, key: 'review_intro' | 'mocks_intro' | 'quiz_intro') => data.copy[key];

/** Mock scorecard dimensions; the slugified label is the key of saved scores. */
export const mockDimensions = (data: Roadmap) =>
  data.copy.mock_scorecard.map((label) => ({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label }));
