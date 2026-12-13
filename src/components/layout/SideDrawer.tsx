'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Archive, Bell, Lightbulb, Tag, Trash2 } from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils/cn';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { href: '/', label: 'Notes', icon: Lightbulb },
  { href: '/reminders', label: 'Reminders', icon: Bell },
];

const SECONDARY_NAV_ITEMS: readonly NavItem[] = [
  { href: '/archive', label: 'Archive', icon: Archive },
  { href: '/trash', label: 'Trash', icon: Trash2 },
];

/**
 * Collapsible Google Keep navigation rail on desktop and slide-over drawer on mobile.
 */
export function SideDrawer() {
  const pathname = usePathname();
  const isDesktopExpanded = useUIStore((s) => s.isDesktopSidebarExpanded);
  const isMobileOpen = useUIStore((s) => s.isMobileDrawerOpen);
  const setMobileDrawerOpen = useUIStore((s) => s.setMobileDrawerOpen);
  const [isHoverExpanded, setIsHoverExpanded] = useState(false);

  const isExpanded = isDesktopExpanded || isHoverExpanded;

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname, setMobileDrawerOpen]);

  useEffect(() => {
    if (!isMobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileOpen, setMobileDrawerOpen]);

  const renderNavLink = (item: NavItem, showLabel: boolean) => {
    const Icon = item.icon;
    const isActive = pathname === item.href;

    return (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
          'group flex h-12 items-center text-sm font-medium tracking-[0.017em] transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
          showLabel
            ? 'w-full gap-5 rounded-r-full pl-6 pr-4'
            : 'mx-auto w-12 justify-center rounded-full',
          isActive
            ? 'bg-keep-nav-active text-keep-text'
            : 'text-keep-text-secondary hover:bg-keep-hover hover:text-keep-text'
        )}
      >
        <Icon
          className={cn(
            'h-5 w-5 shrink-0',
            isActive ? 'text-keep-text' : 'text-keep-text-secondary group-hover:text-keep-text'
          )}
        />
        {showLabel ? <span className="truncate">{item.label}</span> : null}
      </Link>
    );
  };

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <aside
        aria-label="Primary navigation"
        onMouseEnter={() => {
          if (!isDesktopExpanded) setIsHoverExpanded(true);
        }}
        onMouseLeave={() => setIsHoverExpanded(false)}
        className={cn(
          'hidden shrink-0 select-none flex-col bg-keep-bg pt-2 transition-[width] duration-150 md:flex',
          isExpanded ? 'w-[280px]' : 'w-[72px]'
        )}
      >
        <nav className="flex flex-col gap-0.5 pr-3">
          {PRIMARY_NAV_ITEMS.map((item) => renderNavLink(item, isExpanded))}

          {isExpanded ? (
            <div className="my-2 flex items-center gap-3 px-6 py-2 text-xs font-medium uppercase tracking-wider text-keep-text-muted">
              <Tag className="h-3.5 w-3.5" />
              <span>Labels</span>
            </div>
          ) : (
            <div className="my-2 border-t border-keep-border/60" />
          )}

          {SECONDARY_NAV_ITEMS.map((item) => renderNavLink(item, isExpanded))}
        </nav>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/40 transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[280px] flex-col bg-keep-bg pt-4 shadow-keep-elevated">
            <div className="mb-3 flex items-center gap-2.5 px-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-keep-accent">
                <Lightbulb className="h-4 w-4 text-keep-accent-fg" />
              </span>
              <span className="text-[20px] font-normal text-keep-text-secondary">
                Keep Notes
              </span>
            </div>

            <nav className="flex flex-col gap-0.5 pr-3">
              {PRIMARY_NAV_ITEMS.map((item) => renderNavLink(item, true))}

              <div className="my-2 flex items-center gap-3 px-6 py-2 text-xs font-medium uppercase tracking-wider text-keep-text-muted">
                <Tag className="h-3.5 w-3.5" />
                <span>Labels</span>
              </div>

              {SECONDARY_NAV_ITEMS.map((item) => renderNavLink(item, true))}
            </nav>
          </aside>
        </div>
      ) : null}
    </>
  );
}
