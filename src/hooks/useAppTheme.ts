import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { runThemeViewTransition } from '../lib/themeTransition';

export type AppTheme = 'dark' | 'light';

const STORAGE_KEY = 'mindweave-theme';

function readInitialTheme(): AppTheme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function applyRootAppTheme(theme: AppTheme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', theme === 'dark' ? '#090d16' : '#f5f6fb');
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
}

export function useAppTheme() {
  const [appTheme, setAppThemeState] = useState<AppTheme>(readInitialTheme);
  const appThemeRef = useRef<AppTheme>(appTheme);
  appThemeRef.current = appTheme;

  useEffect(() => {
    applyRootAppTheme(appTheme);
  }, [appTheme]);

  const setAppTheme = useCallback((next: AppTheme) => {
    if (next === appThemeRef.current) return;
    runThemeViewTransition(() => {
      applyRootAppTheme(next);
      flushSync(() => {
        setAppThemeState(next);
      });
    }, true);
  }, []);

  const toggleAppTheme = useCallback(() => {
    const next: AppTheme = appThemeRef.current === 'dark' ? 'light' : 'dark';
    runThemeViewTransition(() => {
      applyRootAppTheme(next);
      flushSync(() => {
        setAppThemeState(next);
      });
    }, true);
  }, []);

  return { appTheme, setAppTheme, toggleAppTheme };
}
