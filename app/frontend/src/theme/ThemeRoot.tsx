/* Providers: the Emotion cache carrying the CSP nonce, and the MUI theme built
 * from the Crystalline options for the mode on <html data-theme>. */
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { readCspNonce } from '../lib/nonce';
import { crystallineThemeOptions } from './crystallineMuiTheme.js';
import { currentMode, storedMode, type Mode } from './themeMode';

const nonce = readCspNonce();
/* every <style> Emotion injects carries the nonce, so a strict
 * style-src 'nonce-…' policy keeps MUI's styles */
const emotionCache = createCache({ key: 'css', nonce, prepend: true });

/* MUI's md is 900px; the shell goes off-canvas at 1024px like the CSS track */
const BREAKPOINTS = { values: { xs: 0, sm: 600, md: 1024, lg: 1280, xl: 1536 } };

export function buildTheme(mode: Mode) {
  // breakpoints go into the options, not a second argument: createTheme builds
  // up()/down() from the values it is given first, and a later merge would
  // change the numbers without changing the queries
  return createTheme({ ...crystallineThemeOptions({ mode }), breakpoints: BREAKPOINTS });
}

function useThemeMode(): Mode {
  const [mode, setModeState] = useState<Mode>(() => currentMode());

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setModeState(root.dataset.theme === 'dark' ? 'dark' : 'light');
    });
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  /* follow the OS only until the user chooses */
  useEffect(() => {
    if (storedMode() || !window.matchMedia) return undefined;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      if (storedMode()) return;
      document.documentElement.dataset.theme = event.matches ? 'dark' : 'light';
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return mode;
}

export function ThemeRoot({ children }: { children: ReactNode }) {
  const mode = useThemeMode();
  const theme = useMemo(() => buildTheme(mode), [mode]);
  return (
    <CacheProvider value={emotionCache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CacheProvider>
  );
}
