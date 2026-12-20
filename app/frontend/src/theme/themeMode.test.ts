import { afterEach, describe, expect, it, vi } from 'vitest';
import { readThemeCookie } from './crystallineMuiTheme.js';
import { currentMode, setMode, storedMode, THEME_CHANGE_EVENT, THEME_COOKIE, toggleMode } from './themeMode';

afterEach(() => {
  document.cookie = `${THEME_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  delete document.documentElement.dataset.theme;
});

describe('theme cookie helper', () => {
  it('keeps the legacy dhgh cookie names', () => {
    expect(THEME_COOKIE).toBe('dhgh_theme');
    expect(THEME_CHANGE_EVENT).toBe('dhgh:themechange');
  });

  it('sets the attribute and the cookie, and announces the change', () => {
    const seen = vi.fn();
    document.addEventListener(THEME_CHANGE_EVENT, seen as EventListener);
    expect(setMode('dark')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(readThemeCookie()).toBe('dark');
    expect(storedMode()).toBe('dark');
    expect((seen.mock.calls[0][0] as CustomEvent).detail).toEqual({ theme: 'dark' });
    document.removeEventListener(THEME_CHANGE_EVENT, seen as EventListener);
  });

  it('toggles between light and dark', () => {
    setMode('light');
    expect(toggleMode()).toBe('dark');
    expect(toggleMode()).toBe('light');
    expect(currentMode()).toBe('light');
  });

  it('coerces anything that is not "dark" to light', () => {
    expect(setMode('purple' as 'light')).toBe('light');
  });

  it('has no stored mode until the user chooses', () => {
    expect(storedMode()).toBeNull();
  });

  it('writes Secure only on https', () => {
    const spy = vi.spyOn(document, 'cookie', 'set');
    setMode('dark');
    expect(spy.mock.calls[0][0]).toMatch(/^dhgh_theme=dark;path=\/;max-age=31536000;SameSite=Lax$/);
  });
});
