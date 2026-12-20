/* The app shell: green sidebar, glass topbar, content column. Its loader
 * (authLoader, route id "auth") supplies the user and the AI status. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Suspense, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Link as RouterLink, Outlet, useLoaderData, useLocation, useNavigate } from 'react-router';
import { api, getOrNull } from '@/src/api/client';
import type { LabInstance } from '@/src/api/types';
import {
  CpuIcon,
  DashboardIcon,
  DwennimmenIcon,
  InfinityIcon,
  MagnifierIcon,
  NyansapoIcon,
  ProgressIcon,
  PulseIcon,
  RadarIcon,
  SankofaIcon,
  ScalesIcon,
  TerminalIcon,
  UsersIcon,
} from '@/src/components/icons';
import Header from '@/src/components/shell/Header';
import Sidebar, { SIDEBAR_WIDTH, type NavSection } from '@/src/components/shell/Sidebar';
import { Loading } from '@/src/components/ui';
import { modelChosen, type SessionData } from '@/src/lib/session';

export default function AppLayout() {
  const { user, llm } = useLoaderData() as SessionData;
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true });
  const [open, setOpen] = useState(false);
  const [lab, setLab] = useState<LabInstance | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  /* the lab chip in the topbar; refreshed on each navigation, quietly */
  useEffect(() => {
    let alive = true;
    getOrNull<LabInstance>('/api/labs/instances/current/')
      .then((l) => alive && setLab(l))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    if (isDesktop) setOpen(false);
  }, [isDesktop]);

  const sections = useMemo<NavSection[]>(() => {
    const nav: NavSection[] = [
      {
        label: 'Navigation',
        items: [
          { to: '/', label: 'Dashboard', icon: <DashboardIcon />, end: true },
          { to: '/learn', label: 'Learn · Nyansapo', icon: <NyansapoIcon /> },
          { to: '/progress', label: 'Progress', icon: <ProgressIcon /> },
          { to: '/findings', label: 'Findings · Sankofa', icon: <SankofaIcon /> },
          { to: '/scope', label: 'Scope · Dwennimmen', icon: <DwennimmenIcon /> },
          { to: '/setup', label: 'My AI mentor', icon: <CpuIcon /> },
        ],
      },
      {
        label: 'Modules',
        items: [
          { to: '/pentest', label: 'Penetration testing', icon: <TerminalIcon /> },
          { to: '/soc', label: 'SOC · Monitoring', icon: <PulseIcon /> },
          { to: '/intel', label: 'Threat intelligence', icon: <RadarIcon /> },
          { to: '/grc', label: 'GRC · Compliance', icon: <ScalesIcon /> },
          { to: '/forensics', label: 'Digital forensics', icon: <MagnifierIcon /> },
          { to: '/devsecops', label: 'DevSecOps', icon: <InfinityIcon /> },
        ],
      },
    ];
    if (user.is_instructor) {
      nav.push({
        label: 'Instructor',
        items: [
          { to: '/settings', label: 'AI models', icon: <CpuIcon /> },
          { to: '/class', label: 'Class', icon: <UsersIcon /> },
        ],
      });
    }
    return nav;
  }, [user.is_instructor]);

  const logout = async () => {
    try {
      await api.post('/api/auth/logout/');
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const skipToMain = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById('main')?.focus();
  };

  return (
    <>
      <a className="skip-link" href="#main" onClick={skipToMain}>
        Skip to content
      </a>
      <Sidebar sections={sections} llm={llm} own={user.ai} api={user.api} level={user.level} isDesktop={isDesktop} open={open} onClose={() => setOpen(false)} />
      <Box sx={{ ml: { xs: 0, md: `${SIDEBAR_WIDTH}px` }, isolation: 'isolate', minWidth: 0, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Header
          user={user}
          lab={lab}
          isDesktop={isDesktop}
          sidebarOpen={open}
          onMenu={() => setOpen(true)}
          onLogout={logout}
        />
        <Box
          component="main"
          id="main"
          tabIndex={-1}
          sx={{ flex: 1, width: '100%', maxWidth: 1280, p: { xs: 2, sm: 3, lg: 5 }, pt: { xs: 3, sm: 4, lg: 5 } }}
        >
          {user.is_instructor && llm && !modelChosen(llm) && (
            <Alert severity="info" sx={{ mb: 3 }}>
              <strong>No server AI model is chosen.</strong> Learners without their own AI use the built-in ShellMentor
              Guide for hints and questions. Marking written quiz answers and the industry digest still need a model.{' '}
              <RouterLink to="/settings">Open AI model settings</RouterLink>
            </Alert>
          )}
          {llm && !llm.reachable && modelChosen(llm) && (user.is_instructor || !user.ai) && (
            <Alert severity="info" sx={{ mb: 3 }}>
              The local model server is not answering{llm.error ? ` (${llm.error})` : ''}. AI features will fail until it is back.
            </Alert>
          )}
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </Box>
        <Box
          component="footer"
          sx={(t) => ({
            minHeight: 55,
            display: 'flex',
            alignItems: 'center',
            px: { xs: 2, sm: 3, lg: 5 },
            fontSize: 13,
            color: t.palette.crystalline['color-text-muted'],
            borderTop: `1px solid ${t.palette.crystalline['color-border-subtle']}`,
          })}
        >
          © ShellMentor {new Date().getFullYear()} · Practise only on systems you are authorised to test.
        </Box>
      </Box>
    </>
  );
}
