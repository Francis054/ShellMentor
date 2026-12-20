/* The 64px glass topbar with the kente stripe under it: hamburger (below
 * 1024px), lab chip, theme toggle, and the user chip with sign-out. */
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { styled } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState } from 'react';
import type { LabInstance, User } from '../../api/types';
import { initials } from '../../lib/format';
import { currentMode, THEME_CHANGE_EVENT, toggleMode } from '../../theme/themeMode';
import { LogoutIcon, MenuIcon, MoonIcon, SunIcon } from '../icons';
import { Badge } from '../ui';
import { SIDEBAR_ID } from './Sidebar';

const Bar = styled('header')(({ theme }) => {
  const gh = theme.palette.dhgh.gh;
  return {
    position: 'sticky',
    top: 0,
    zIndex: 90,
    height: 64,
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: '0 40px',
    background: theme.palette.header.background,
    backdropFilter: theme.palette.header.blur,
    WebkitBackdropFilter: theme.palette.header.blur,
    borderBottom: `1px solid ${theme.palette.header.border}`,
    '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': {
      background: theme.palette.header.backgroundOpaque,
    },
    /* kente stripe: red, gold, green, black, gold */
    '&::after': {
      content: '""',
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: -5,
      height: 5,
      pointerEvents: 'none',
      background: `repeating-linear-gradient(90deg, ${gh.red} 0 40px, ${gh.gold} 40px 64px, ${gh.green} 64px 104px, ${gh.black} 104px 112px, ${gh.gold} 112px 120px)`,
    },
    [theme.breakpoints.down('sm')]: { padding: '0 16px', gap: 12 },
    '& .theme-toggle': {
      width: 32,
      height: 32,
      border: `1px solid ${theme.palette.crystalline['color-border']}`,
      '& svg': { width: 16, height: 16 },
    },
  };
});

const UserChip = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  '& .user-name': {
    display: 'flex',
    flexDirection: 'column',
    lineHeight: 1.2,
    fontSize: 13,
    fontWeight: 600,
    color: theme.palette.text.primary,
  },
  '& .user-name small': { fontWeight: 400, fontSize: 11, color: theme.palette.crystalline['color-text-muted'] },
  [theme.breakpoints.down('sm')]: { '& .user-name': { display: 'none' } },
}));

interface HeaderProps {
  user: User;
  lab: LabInstance | null;
  isDesktop: boolean;
  sidebarOpen: boolean;
  onMenu: () => void;
  onLogout: () => void;
}

export default function Header({ user, lab, isDesktop, sidebarOpen, onMenu, onLogout }: HeaderProps) {
  const [mode, setModeState] = useState(currentMode);
  useEffect(() => {
    const onChange = () => setModeState(currentMode());
    document.addEventListener(THEME_CHANGE_EVENT, onChange);
    return () => document.removeEventListener(THEME_CHANGE_EVENT, onChange);
  }, []);
  const dark = mode === 'dark';

  return (
    <Bar>
      {!isDesktop && (
        <IconButton
          aria-label="Open navigation"
          aria-controls={SIDEBAR_ID}
          aria-expanded={sidebarOpen}
          onClick={onMenu}
          sx={{ '& svg': { width: 20, height: 20 } }}
        >
          <MenuIcon />
        </IconButton>
      )}
      <Box sx={{ mr: 'auto', display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        {lab && lab.status !== 'stopped' && (
          <Badge
            tint={lab.status === 'running' ? 'mint' : lab.status === 'failed' ? 'red' : 'amber'}
            label={`Lab · ${lab.template} · ${lab.status}`}
          />
        )}
      </Box>
      <Tooltip title={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
        <IconButton
          className="theme-toggle"
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={dark}
          onClick={() => setModeState(toggleMode())}
        >
          {dark ? <SunIcon /> : <MoonIcon />}
        </IconButton>
      </Tooltip>
      <UserChip>
        <Avatar aria-hidden="true">{initials(user.full_name, user.email)}</Avatar>
        <span className="user-name">
          {user.full_name || user.email}
          <small>{user.is_instructor ? 'Instructor' : `Learner · ${user.level}`}</small>
        </span>
      </UserChip>
      <Tooltip title="Sign out">
        <IconButton aria-label="Sign out" onClick={onLogout} sx={{ '& svg': { width: 18, height: 18 } }}>
          <LogoutIcon />
        </IconButton>
      </Tooltip>
    </Bar>
  );
}
