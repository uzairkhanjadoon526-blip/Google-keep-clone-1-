'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Keyboard,
  LayoutGrid,
  List,
  Menu,
  Monitor,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { SelectionBar } from '@/components/layout/SelectionBar';
import { getLabelById } from '@/lib/db/repositories/labelRepository';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils/cn';
import { SyncStatus } from '@/components/layout/SyncStatus';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Keep',
  '/reminders': 'Reminders',
  '/archive': 'Archive',
  '/trash': 'Trash',
  '/search': 'Search',
};

/**
 * Responsive Google Keep top header with drawer trigger, search bar, view toggle, and theme switcher.
 */
export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const theme = useUIStore((s) => s.theme);
  const cycleTheme = useUIStore((s) => s.cycleTheme);
  const viewMode = useUIStore((s) => s.viewMode);
  const toggleViewMode = useUIStore((s) => s.toggleViewMode);
  const toggleDesktopSidebar = useUIStore((s) => s.toggleDesktopSidebar);
  const isMobileDrawerOpen = useUIStore((s) => s.isMobileDrawerOpen);
  const setMobileDrawerOpen = useUIStore((s) => s.setMobileDrawerOpen);
  const searchQuery = useUIStore((s) => s.searchQuery);
  const setSearchQuery = useUIStore((s) => s.setSearchQuery);
  const searchFilter = useUIStore((s) => s.searchFilter);
  const clearSearchFilters = useUIStore((s) => s.clearSearchFilters);
  const openShortcutsModal = useUIStore((s) => s.openShortcutsModal);
  const hasSelection = useUIStore((s) => s.selectedNoteIds.length > 0);
  const hasAnySearchOrFilter =
    searchQuery.length > 0 ||
    Boolean(searchFilter.type || searchFilter.labelId || searchFilter.color);

  const labelRouteId = pathname.startsWith('/label/')
    ? decodeURIComponent(pathname.replace('/label/', ''))
    : null;

  const activeLabel = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !labelRouteId) return undefined;
    return getLabelById(labelRouteId);
  }, [labelRouteId]);

  if (hasSelection) {
    return <SelectionBar />;
  }

  const headerTitle = labelRouteId
    ? activeLabel?.name ?? 'Label'
    : ROUTE_TITLES[pathname] ?? 'Keep';
  const isHome = pathname === '/';

  const handleMenuClick = () => {
    if (window.innerWidth < 768) {
      setMobileDrawerOpen(!isMobileDrawerOpen);
    } else {
      toggleDesktopSidebar();
    }
  };

  const handleSearchFocus = () => {
    setIsSearchFocused(true);
    if (pathname !== '/search') {
      router.push('/search');
    }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    if (pathname !== '/search') {
      router.push('/search');
    }
  };

  const handleClearSearch = () => {
    clearSearchFilters();
    searchInputRef.current?.focus();
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeLabel =
    theme === 'dark'
      ? 'Theme: Dark (click to switch)'
      : theme === 'light'
        ? 'Theme: Light (click to switch)'
        : 'Theme: System (click to switch)';

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-2 border-b border-keep-border bg-keep-bg px-2 sm:px-4">
      {/* Left: Menu + Keep Logo / Route Title */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2 md:min-w-[232px]">
        <IconButton label="Main menu" size="lg" onClick={handleMenuClick}>
          <Menu className="h-5 w-5" />
        </IconButton>

        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
        >
          {isHome ? (
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-keep-accent"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-keep-accent-fg">
                <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z" />
              </svg>
            </span>
          ) : null}
          <span className="text-[22px] font-normal tracking-tight text-keep-text-secondary">
            {headerTitle}
          </span>
        </Link>
      </div>

      {/* Center: Google Keep Search Bar */}
      <div className="flex flex-1 justify-start md:max-w-[720px]">
        <div
          className={cn(
            'flex h-12 w-full items-center gap-1 rounded-lg border border-transparent bg-keep-search px-2 transition-colors',
            isSearchFocused && 'border-keep-border bg-keep-search-focus'
          )}
        >
          <IconButton
            label="Search"
            size="md"
            onClick={() => searchInputRef.current?.focus()}
            className="text-keep-text-secondary"
          >
            <Search className="h-5 w-5" />
          </IconButton>

          <input
            id="keep-global-search"
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onFocus={handleSearchFocus}
            onBlur={() => setIsSearchFocused(false)}
            onChange={handleSearchChange}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (hasAnySearchOrFilter) {
                  clearSearchFilters();
                } else {
                  searchInputRef.current?.blur();
                }
              }
            }}
            placeholder="Search"
            aria-label="Search notes"
            className="h-full w-full bg-transparent text-base text-keep-text placeholder:text-keep-text-secondary focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />

          {hasAnySearchOrFilter ? (
            <IconButton label="Clear search" size="md" onClick={handleClearSearch}>
              <X className="h-5 w-5" />
            </IconButton>
          ) : null}
        </div>
      </div>

      {/* Right: View Mode Toggle + Theme Cycle + Keyboard Shortcuts + Profile */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <IconButton
          label={viewMode === 'grid' ? 'List view' : 'Grid view'}
          size="lg"
          onClick={toggleViewMode}
        >
          {viewMode === 'grid' ? (
            <List className="h-5 w-5" />
          ) : (
            <LayoutGrid className="h-5 w-5" />
          )}
        </IconButton>

        <IconButton label={themeLabel} size="lg" onClick={cycleTheme}>
          <ThemeIcon className="h-5 w-5" />
        </IconButton>

        <IconButton
          label="Keyboard shortcuts (?)"
          size="lg"
          onClick={openShortcutsModal}
          className="hidden sm:inline-flex"
        >
          <Keyboard className="h-5 w-5" />
        </IconButton>

        <SyncStatus />

        <div
          className="ml-1 hidden h-8 w-8 items-center justify-center rounded-full bg-keep-accent/25 text-xs font-semibold text-keep-text sm:flex"
          title="Local Workspace"
          aria-label="Local Workspace"
        >
          L
        </div>
      </div>
    </header>
  );
}
