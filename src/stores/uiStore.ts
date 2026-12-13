'use client';

import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ViewMode = 'grid' | 'list';

interface UIState {
  theme: ThemePreference;
  viewMode: ViewMode;
  isDesktopSidebarExpanded: boolean;
  isMobileDrawerOpen: boolean;
  searchQuery: string;
  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => void;
  setViewMode: (viewMode: ViewMode) => void;
  toggleViewMode: () => void;
  toggleDesktopSidebar: () => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
}

const THEME_STORAGE_KEY = 'keep-theme-preference';
const VIEW_STORAGE_KEY = 'keep-view-mode';

/**
 * Ephemeral shell and layout UI state shared across Keep navigation components.
 */
export const useUIStore = create<UIState>((set, get) => ({
  theme: 'system',
  viewMode: 'grid',
  isDesktopSidebarExpanded: true,
  isMobileDrawerOpen: false,
  searchQuery: '',

  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
    set({ theme });
  },

  cycleTheme: () => {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const current = get().theme;
    const next = order[(order.indexOf(current) + 1) % order.length];
    get().setTheme(next);
  },

  setViewMode: (viewMode) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    }
    set({ viewMode });
  },

  toggleViewMode: () => {
    const next: ViewMode = get().viewMode === 'grid' ? 'list' : 'grid';
    get().setViewMode(next);
  },

  toggleDesktopSidebar: () =>
    set((state) => ({ isDesktopSidebarExpanded: !state.isDesktopSidebarExpanded })),

  setMobileDrawerOpen: (open) => set({ isMobileDrawerOpen: open }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),
}));

export { THEME_STORAGE_KEY, VIEW_STORAGE_KEY };
