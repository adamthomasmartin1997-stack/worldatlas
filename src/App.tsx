import { lazy, type ComponentType } from 'react';
import { createBrowserRouter, createHashRouter, Navigate, RouterProvider, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';

/**
 * Every page except the home page loads when it's first opened, so a phone downloads only what it
 * needs (the Layout shows a short loading message meanwhile).
 */
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => load().then((m) => ({ default: m[name] })));
}
const OffTheMap = page(() => import('./pages/games/OffTheMap'), 'OffTheMap');
const Subject = page(() => import('./pages/Subject'), 'Subject');
const Countries = page(() => import('./pages/Countries'), 'Countries');
const CountryProfile = page(() => import('./pages/CountryProfile'), 'CountryProfile');
const CountryQuiz = page(() => import('./pages/CountryQuiz'), 'CountryQuiz');
const StateProfile = page(() => import('./pages/StateProfile'), 'StateProfile');
const History = page(() => import('./pages/History'), 'History');
const EventPage = page(() => import('./pages/EventPage'), 'EventPage');
const EraPage = page(() => import('./pages/EraPage'), 'EraPage');
const Meanwhile = page(() => import('./pages/Meanwhile'), 'Meanwhile');
const Games = page(() => import('./pages/Games'), 'Games');
const NameTheCountries = page(() => import('./pages/games/NameTheCountries'), 'NameTheCountries');
const FindOnMap = page(() => import('./pages/games/FindOnMap'), 'FindOnMap');
const Capitals = page(() => import('./pages/games/Capitals'), 'Capitals');
const Flags = page(() => import('./pages/games/Flags'), 'Flags');
const Silhouettes = page(() => import('./pages/games/Silhouettes'), 'Silhouettes');
const MysteryCountry = page(() => import('./pages/games/MysteryCountry'), 'MysteryCountry');
const HigherLower = page(() => import('./pages/games/HigherLower'), 'HigherLower');
const Review = page(() => import('./pages/games/Review'), 'Review');
const TimelineGame = page(() => import('./pages/games/TimelineGame'), 'TimelineGame');
const BorderChain = page(() => import('./pages/games/BorderChain'), 'BorderChain');
const WhoAmI = page(() => import('./pages/games/WhoAmI'), 'WhoAmI');
const SpeedRound = page(() => import('./pages/games/SpeedRound'), 'SpeedRound');
const NameTheCapitals = page(() => import('./pages/games/NameTheCapitals'), 'NameTheCapitals');
const Data = page(() => import('./pages/Data'), 'Data');
const DataSources = page(() => import('./pages/DataSources'), 'DataSources');
const ContentReview = page(() => import('./pages/ContentReview'), 'ContentReview');
const DataTopic = page(() => import('./pages/DataTopic'), 'DataTopic');
const ExploreTheme = page(() => import('./pages/ExploreTheme'), 'ExploreTheme');
const NotFound = page(() => import('./pages/NotFound'), 'NotFound');
const DeepDive = page(() => import('./pages/DeepDive'), 'DeepDive');

/** Sends an old address to its new home, keeping ?level= and other settings. */
function RedirectKeepingQuery({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

/** /explore?region=europe now lives on the Countries page; /explore#sport on the Sport tab. */
function OldExplore() {
  const { search, hash } = useLocation();
  const subject = hash.slice(1);
  return <Navigate to={['geography', 'culture', 'politics', 'science', 'sport'].includes(subject) ? `/${subject}` : `/countries${search}`} replace />;
}

const createRouter = import.meta.env.VITE_HASH_ROUTER ? createHashRouter : createBrowserRouter;
const router = createRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      // Explore was split into one tab per subject in December 2026; old links still work.
      { path: '/explore', element: <OldExplore /> },
      { path: '/explore/:theme', element: <ExploreTheme /> },
      ...['geography', 'culture', 'politics', 'science', 'sport'].flatMap((id) => [
        { path: `/${id}`, element: <Subject key={id} /> },
        { path: `/${id}/:theme`, element: <ExploreTheme /> },
      ]),
      { path: '/countries', element: <Countries /> },
      { path: '/countries/:code', element: <CountryProfile /> },
      { path: '/countries/:code/quiz/:topic', element: <CountryQuiz /> },
      { path: '/countries/:code/states/:state', element: <StateProfile /> },
      { path: '/countries/:code/:section', element: <DeepDive /> },
      { path: '/history', element: <History /> },
      { path: '/history/events/:id', element: <EventPage /> },
      { path: '/history/eras/:slug', element: <EraPage /> },
      { path: '/history/meanwhile', element: <Meanwhile /> },
      { path: '/games', element: <Games /> },
      { path: '/games/name-the-countries', element: <NameTheCountries /> },
      { path: '/games/find-on-map', element: <FindOnMap /> },
      { path: '/games/capitals', element: <Capitals /> },
      { path: '/games/flags', element: <Flags /> },
      { path: '/games/silhouettes', element: <Silhouettes /> },
      { path: '/games/mystery', element: <MysteryCountry /> },
      { path: '/games/higher-lower', element: <HigherLower /> },
      { path: '/games/border-chain', element: <BorderChain /> },
      { path: '/games/review', element: <Review /> },
      { path: '/games/timeline', element: <TimelineGame /> },
      // Which came first? became Timeline builder (more events, weak spots); old links still work.
      { path: '/games/which-came-first', element: <RedirectKeepingQuery to="/games/timeline" /> },
      { path: '/games/who-am-i', element: <WhoAmI /> },
      { path: '/games/off-the-map', element: <OffTheMap /> },
      { path: '/games/long-shot', element: <RedirectKeepingQuery to="/games/off-the-map" /> },
      { path: '/games/speed-round', element: <SpeedRound /> },
      { path: '/games/name-the-capitals', element: <NameTheCapitals /> },
      { path: '/data', element: <Data /> },
      { path: '/data/sources', element: <DataSources /> },
      { path: '/data/review', element: <ContentReview /> },
      { path: '/data/:measure', element: <DataTopic /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
