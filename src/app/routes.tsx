// Route → screen. Imports ONLY from each feature's index.ts, so feature agents never edit this file:
// keep the exported component names and props in sync with the comments in each index.ts.
import type { Route } from '../lib/router.ts';
import * as landing from '../features/landing/index.ts';
import * as today from '../features/today/index.ts';
import * as plan from '../features/plan/index.ts';
import * as practice from '../features/practice/index.ts';
import * as progress from '../features/progress/index.ts';
import * as about from '../features/about/index.ts';
import { NotFound } from './NotFound.tsx';

export function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'landing': return <landing.LandingScreen />;
    case 'today': return <today.TodayScreen day={route.day} />;
    case 'plan': return <plan.PlanScreen />;
    case 'week': return <plan.WeekScreen week={route.week} />;
    case 'projects': return <plan.ProjectsScreen />;
    case 'project': return <plan.ProjectScreen id={route.id} />;
    case 'library': return <plan.LibraryScreen />;
    case 'concepts': return <plan.ConceptsScreen />;
    case 'practice': return <practice.PracticeScreen />;
    case 'review': return <practice.ReviewScreen />;
    case 'quiz': return <practice.QuizScreen week={route.week} />;
    case 'stories': return <practice.StoriesScreen />;
    case 'dsa': return <practice.DsaScreen />;
    case 'mocks': return <practice.MocksScreen />;
    case 'progress': return <progress.ProgressScreen />;
    case 'log': return <progress.LogScreen />;
    case 'retro': return <progress.RetroScreen week={route.week} />;
    case 'budget': return <progress.BudgetScreen />;
    case 'about': return <about.AboutScreen />;
    case 'fork': return <about.ForkScreen />;
    case 'notFound': return <NotFound />;
  }
}

export const Celebrate = progress.Celebrate;
export const Onboarding = landing.Onboarding;
