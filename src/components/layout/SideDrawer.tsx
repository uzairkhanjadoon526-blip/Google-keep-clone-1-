'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, Bell, Lightbulb, LogOut, Pencil, Settings, Tag, Trash2, User } from 'lucide-react';
import { listLabels } from '@/lib/db/repositories/labelRepository';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils/cn';
import type { Label } from '@/types/domain';
import { signOut, getCurrentUser, onAuthStateChange } from '@/lib/remote/supabase/auth';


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
  { href: '/settings', label: 'Settings', icon: Settings },
];

/**
 * Collapsible Google Keep navigation rail on desktop and slide-over drawer on mobile.
 */
export function SideDrawer() {
  const pathname = usePathname();
  const router = useRouter();
  const isDesktopExpanded = useUIStore((s) => s.isDesktopSidebarExpanded);
  const isMobileOpen = useUIStore((s) => s.isMobileDrawerOpen);
  const setMobileDrawerOpen = useUIStore((s) => s.setMobileDrawerOpen);
  const openEditLabelsModal = useUIStore((s) => s.openEditLabelsModal);
  const [isHoverExpanded, setIsHoverExpanded] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ id: string; email: string | null } | null>(null);

  const labels = useLiveQuery(async () => {
    if (typeof window === 'undefined') return [];
    return listLabels();
  }, []);

  const isExpanded = isDesktopExpanded || isHoverExpanded;

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname, setMobileDrawerOpen]);

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      const user = await getCurrentUser();
      if (mounted) {
        setCurrentUser(user);
      }
    };

    initAuth();

    const unsubscribe = onAuthStateChange((user) => {
      if (!mounted) return;
      setCurrentUser(user);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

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

  const navItemClass = (isActive: boolean, showLabel: boolean) =>
    cn(
      'group flex h-12 items-center text-sm font-medium tracking-[0.017em] transition-colors',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
      showLabel
        ? 'w-full gap-5 rounded-r-full pl-6 pr-4'
        : 'mx-auto w-12 justify-center rounded-full',
      isActive
        ? 'bg-keep-nav-active text-keep-text'
        : 'text-keep-text-secondary hover:bg-keep-hover hover:text-keep-text'
    );

  const renderNavLink = (item: NavItem, showLabel: boolean) => {
    const Icon = item.icon;
    const isActive = pathname === item.href;

    return (
      <Link key={item.href} href={item.href} className={navItemClass(isActive, showLabel)}>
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

  const renderLabelLinks = (labelList: Label[], showLabel: boolean) => (
    <>
      {labelList.map((label) => {
        const href = `/label/${encodeURIComponent(label.id)}`;
        const isActive = pathname === href;
        return (
          <Link
            key={label.id}
            href={href}
            title={label.name}
            className={navItemClass(isActive, showLabel)}
          >
            <Tag
              className={cn(
                'h-5 w-5 shrink-0',
                isActive ? 'text-keep-text' : 'text-keep-text-secondary group-hover:text-keep-text'
              )}
            />
            {showLabel ? <span className="truncate">{label.name}</span> : null}
          </Link>
        );
      })}

      <button
        type="button"
        onClick={openEditLabelsModal}
        title="Edit labels"
        className={navItemClass(false, showLabel)}
      >
        <Pencil className="h-5 w-5 shrink-0 text-keep-text-secondary group-hover:text-keep-text" />
        {showLabel ? <span className="truncate">Edit labels</span> : null}
      </button>
    </>
  );

  const labelList = labels ?? [];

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
          {renderLabelLinks(labelList, isExpanded)}
          {SECONDARY_NAV_ITEMS.map((item) => renderNavLink(item, isExpanded))}
          {currentUser ? (
            <button
              type="button"
              onClick={async () => {
                await signOut();
                setCurrentUser(null);
              }}
              className={navItemClass(false, isExpanded)}
            >
              <LogOut className="h-5 w-5 shrink-0 text-keep-text-secondary group-hover:text-keep-text" />
              {isExpanded ? (
                <span className="truncate text-[11px]">Sign out</span>
              ) : null}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.push('/auth/sign-in')}
              className={navItemClass(false, isExpanded)}
            >
              <User className="h-5 w-5 shrink-0 text-keep-text-secondary group-hover:text-keep-text" />
              {isExpanded ? (
                <span className="truncate text-[11px]">Sign in</span>
              ) : null}
            </button>
          )}
        </nav>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/40 transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[280px] flex-col overflow-y-auto border-r border-keep-border bg-keep-bg pt-4">
            <div className="mb-3 flex items-center gap-2.5 px-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-keep-accent">
                <Lightbulb className="h-4 w-4 text-keep-accent-fg" />
              </span>
              <span className="text-[20px] font-normal text-keep-text-secondary">
                Keep Notes
              </span>
            </div>

            <nav className="flex flex-col gap-0.5 pr-3 pb-6">
              {PRIMARY_NAV_ITEMS.map((item) => renderNavLink(item, true))}
              {renderLabelLinks(labelList, true)}
              {SECONDARY_NAV_ITEMS.map((item) => renderNavLink(item, true))}
              {currentUser ? (
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setCurrentUser(null);
                  }}
                  className={navItemClass(false, true)}
                >
                  <LogOut className="h-5 w-5 shrink-0 text-keep-text-secondary" />
                  <span className="text-[11px]">Sign out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    router.push('/auth/sign-in');
                  }}
                  className={navItemClass(false, true)}
                >
                  <User className="h-5 w-5 shrink-0 text-keep-text-secondary" />
                  <span className="text-[11px]">Sign in</span>
                </button>
              )}
            </nav>
          </aside>
        </div>
      ) : null}
    </>
  );
}
