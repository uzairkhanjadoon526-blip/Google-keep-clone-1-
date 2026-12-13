'use client';

import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ViewMode = 'grid' | 'list';

export interface ToastItem {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => Promise<void> | void;
}

interface UIState {
  theme: ThemePreference;
  viewMode: ViewMode;
  isDesktopSidebarExpanded: boolean;
  isMobileDrawerOpen: boolean;
  searchQuery: string;
  activeNoteId: string | null;
  selectedNoteIds: string[];
  isEditLabelsOpen: boolean;
  toast: ToastItem | null;
  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => void;
  setViewMode: (viewMode: ViewMode) => void;
  toggleViewMode: () => void;
  toggleDesktopSidebar: () => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  openNoteModal: (noteId: string) => void;
  closeNoteModal: () => void;
  toggleNoteSelection: (noteId: string) => void;
  selectNotes: (noteIds: string[]) => void;
  clearSelection: () => void;
  openEditLabelsModal: () => void;
  closeEditLabelsModal: () => void;
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: () => void;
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
  activeNoteId: null,
  selectedNoteIds: [],
  isEditLabelsOpen: false,
  toast: null,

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

  openNoteModal: (activeNoteId) => set({ activeNoteId }),

  closeNoteModal: () => set({ activeNoteId: null }),

  toggleNoteSelection: (noteId) =>
    set((state) => {
      const exists = state.selectedNoteIds.includes(noteId);
      return {
        selectedNoteIds: exists
          ? state.selectedNoteIds.filter((id) => id !== noteId)
          : [...state.selectedNoteIds, noteId],
      };
    }),

  selectNotes: (noteIds) => set({ selectedNoteIds: Array.from(new Set(noteIds)) }),

  clearSelection: () => set({ selectedNoteIds: [] }),

  openEditLabelsModal: () =>
    set({ isEditLabelsOpen: true, isMobileDrawerOpen: false }),

  closeEditLabelsModal: () => set({ isEditLabelsOpen: false }),

  showToast: (toast) =>
    set({
      toast: {
        ...toast,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      },
    }),

  dismissToast: () => set({ toast: null }),
}));

export { THEME_STORAGE_KEY, VIEW_STORAGE_KEY };
