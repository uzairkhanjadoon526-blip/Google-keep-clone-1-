'use client';

import React, { useEffect } from 'react';
import {
  THEME_STORAGE_KEY,
  VIEW_STORAGE_KEY,
  useUIStore,
  type ThemePreference,
  type ViewMode,
} from '@/stores/uiStore';

/**
 * Hydrates persisted UI preferences and synchronizes the `.dark` root class with system or user preference.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const setViewMode = useUIStore((s) => s.setViewMode);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null;
    if (savedTheme === 'system' || savedTheme === 'light' || savedTheme === 'dark') {
      setTheme(savedTheme);
    }

    const savedView = window.localStorage.getItem(VIEW_STORAGE_KEY) as ViewMode | null;
    if (savedView === 'grid' || savedView === 'list') {
      setViewMode(savedView);
    }
  }, [setTheme, setViewMode]);

  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      root.classList.toggle('dark', isDark);
      const themeColorMeta = document.querySelector('meta[name="theme-color"]');
      if (themeColorMeta) {
        themeColorMeta.setAttribute('content', isDark ? '#202124' : '#ffffff');
      }
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [theme]);

  return <>{children}</>;
}
