/* The dark-mode primitives, typed, on the ShellMentor cookie (dhgh_theme) and
 * event (dhgh:themechange). The <html data-theme> attribute is the source of
 * truth; React observes it (see ThemeRoot). */
import {
  applyThemeMode,
  readThemeCookie,
  resolveInitialMode,
  THEME_CHANGE_EVENT,
  THEME_COOKIE,
  type Mode,
} from './crystallineMuiTheme.js';

export { THEME_CHANGE_EVENT, THEME_COOKIE };
export type { Mode };

/** The mode the page is showing now: the attribute, else cookie/OS. */
export function currentMode(): Mode {
  const attr = typeof document !== 'undefined' ? document.documentElement.dataset.theme : undefined;
  if (attr === 'dark' || attr === 'light') return attr;
  return resolveInitialMode();
}

/** The user's stored choice, or null while the OS preference is followed. */
export function storedMode(): Mode | null {
  const value = readThemeCookie();
  return value === 'dark' || value === 'light' ? value : null;
}

/** Set the mode: attribute, cookie (Secure only on https), change event. */
export function setMode(mode: Mode): Mode {
  return applyThemeMode(mode);
}

export function toggleMode(): Mode {
  return setMode(currentMode() === 'dark' ? 'light' : 'dark');
}
