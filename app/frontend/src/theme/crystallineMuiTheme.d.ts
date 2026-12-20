/* Types for the vendored, import-free crystallineMuiTheme.js. */
import type { SxProps, Theme, ThemeOptions } from '@mui/material/styles';

export type Mode = 'light' | 'dark';
export type TokenBag = Record<string, string>;

export const crystallineTokens: {
  light: TokenBag;
  dark: TokenBag;
  space: Record<1 | 2 | 3 | 4 | 5 | 6, number>;
  radius: { base: number; card: number; badge: number; chip: number };
  font: { family: string; mono: string };
};

export function cssVar(name: string): string;
export function token(mode: Mode, name: string): string;
export function crystallineCssVarsObject(patch?: { light?: TokenBag; dark?: TokenBag }): Record<string, unknown>;
export function crystallineCssVarsText(patch?: { light?: TokenBag; dark?: TokenBag }): string;

export const BADGE_TINTS: string[];
export const SEVERITY_TINTS: string[];

export function crystallineThemeOptions(opts?: {
  mode?: Mode;
  tokens?: TokenBag | { light?: TokenBag; dark?: TokenBag };
  emitCssVariables?: boolean;
  glassCards?: boolean;
}): ThemeOptions;

export const crystallineSx: {
  eyebrow: (mode?: Mode) => SxProps<Theme>;
  microLabel: (mode?: Mode) => SxProps<Theme>;
  glassCard: (mode?: Mode) => SxProps<Theme>;
  focusRing: (mode?: Mode) => SxProps<Theme>;
  badge: (tint: string, mode?: Mode) => SxProps<Theme>;
};

export const THEME_COOKIE: string;
export const THEME_CHANGE_EVENT: string;

interface NameOpts {
  cookie?: string;
  event?: string;
}
export function readThemeCookie(opts?: NameOpts): string | null;
export function resolveInitialMode(opts?: NameOpts): Mode;
export function applyThemeMode(mode: string, opts?: NameOpts): Mode;
export function themeInitSnippet(opts?: { light?: TokenBag; dark?: TokenBag; cookie?: string }): string;
