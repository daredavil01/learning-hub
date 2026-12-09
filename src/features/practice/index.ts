// Practice feature screens. Prop types are the contract with src/app/routes.tsx.
import './styles.css';
export { PracticeScreen } from './PracticeScreen.tsx'; // ()
export { ReviewScreen } from './ReviewScreen.tsx'; // ()
export { QuizScreen } from './QuizScreen.tsx'; // ({ week })
export { StoriesScreen } from './StoriesScreen.tsx'; // ()
export { DsaScreen } from './DsaScreen.tsx'; // ()
export { MocksScreen } from './MocksScreen.tsx'; // ()
// For other features (Today's review card, Plan's week quiz badge, Progress):
//   useDeck() → { deck, summary: { due, fresh, queue, next, mastery, … }, today }; link to '/practice/review?start=1'.
//   deckFor(hub) is the same without React. useQuizData(weekId) → { items, attempts, status: quizStatus(…) }.
export { useDeck, deckFor } from './shared.tsx';
export { useQuizData } from './QuizScreen.tsx';
