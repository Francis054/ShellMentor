/* The route table: createBrowserRouter with loaders, and React.lazy per page
 * so each route downloads only its own code. */
import { lazy } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { authLoader, guestLoader, installLoader, landingLoader, setupLoader } from './loaders/auth';
import {
  classLoader,
  dashboardLoader,
  devsecopsLoader,
  findingsLoader,
  forensicsLoader,
  grcLoader,
  intelLoader,
  learnLoader,
  lessonLoader,
  missionLoader,
  pentestLoader,
  progressLoader,
  scenarioLoader,
  scopeLoader,
  settingsLoader,
  socLoader,
} from './loaders/data';
import FullPageLoading from './FullPageLoading';
import RouteError from './RouteError';

const AppLayout = lazy(() => import('./(authenticated)/layout'));
const Dashboard = lazy(() => import('./(authenticated)/dashboard/page'));
const Learn = lazy(() => import('./(authenticated)/learn/page'));
const LessonPage = lazy(() => import('./(authenticated)/learn/lesson'));
const ProgressPage = lazy(() => import('./(authenticated)/progress/page'));
const Findings = lazy(() => import('./(authenticated)/findings/page'));
const Scope = lazy(() => import('./(authenticated)/scope/page'));
const Pentest = lazy(() => import('./(authenticated)/pentest/page'));
const Soc = lazy(() => import('./(authenticated)/soc/page'));
const Intel = lazy(() => import('./(authenticated)/intel/page'));
const Grc = lazy(() => import('./(authenticated)/grc/page'));
const Forensics = lazy(() => import('./(authenticated)/forensics/page'));
const DevSecOps = lazy(() => import('./(authenticated)/devsecops/page'));
const ScenarioPage = lazy(() => import('./(authenticated)/practice/scenario'));
const MissionPage = lazy(() => import('./(authenticated)/missions/page'));
const Settings = lazy(() => import('./(authenticated)/settings/page'));
const ClassPage = lazy(() => import('./(authenticated)/class/page'));
const NotFound = lazy(() => import('./(authenticated)/not-found'));

const AuthLayout = lazy(() => import('./(unauthenticated)/layout'));
const Login = lazy(() => import('./(unauthenticated)/login/page'));
const Signup = lazy(() => import('./(unauthenticated)/signup/page'));
const Setup = lazy(() => import('./setup/page'));
const Install = lazy(() => import('./install/page'));
const Landing = lazy(() => import('./(public)/home/page'));

export const routes: RouteObject[] = [
  {
    path: '/',
    id: 'auth',
    loader: authLoader,
    element: <AppLayout />,
    errorElement: <RouteError standalone />,
    hydrateFallbackElement: <FullPageLoading />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, loader: dashboardLoader, element: <Dashboard /> },
          { path: 'learn', loader: learnLoader, element: <Learn /> },
          { path: 'learn/:lesson', loader: lessonLoader, element: <LessonPage /> },
          { path: 'progress', loader: progressLoader, element: <ProgressPage /> },
          { path: 'findings', loader: findingsLoader, element: <Findings /> },
          { path: 'scope', loader: scopeLoader, element: <Scope /> },
          { path: 'pentest', loader: pentestLoader, element: <Pentest /> },
          { path: 'soc', loader: socLoader, element: <Soc /> },
          { path: 'intel', loader: intelLoader, element: <Intel /> },
          { path: 'grc', loader: grcLoader, element: <Grc /> },
          { path: 'forensics', loader: forensicsLoader, element: <Forensics /> },
          { path: 'devsecops', loader: devsecopsLoader, element: <DevSecOps /> },
          { path: 'practice/:slug', loader: scenarioLoader, element: <ScenarioPage /> },
          { path: 'missions/:slug', loader: missionLoader, element: <MissionPage /> },
          { path: 'settings', loader: settingsLoader, element: <Settings /> },
          { path: 'class', loader: classLoader, element: <ClassPage /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
  {
    path: '/welcome',
    loader: landingLoader,
    element: <Landing />,
    errorElement: <RouteError standalone />,
    hydrateFallbackElement: <FullPageLoading />,
  },
  {
    element: <AuthLayout />,
    errorElement: <RouteError standalone />,
    hydrateFallbackElement: <FullPageLoading />,
    children: [
      { path: 'login', loader: guestLoader, element: <Login /> },
      { path: 'signup', loader: guestLoader, element: <Signup /> },
      { path: 'setup', loader: setupLoader, element: <Setup /> },
      { path: 'install', loader: installLoader, element: <Install /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
