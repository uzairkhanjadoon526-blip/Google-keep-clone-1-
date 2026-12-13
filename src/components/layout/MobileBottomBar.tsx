'use client';

import React from 'react';
import Link from 'next/link';
import { Brush, CheckSquare, Image as ImageIcon, Mic, Plus } from 'lucide-react';

const QUICK_ACTIONS = [
  { href: '/?compose=list', label: 'New list', icon: CheckSquare },
  { href: '/?compose=drawing', label: 'New drawing note', icon: Brush },
  { href: '/?compose=audio', label: 'New audio note', icon: Mic },
  { href: '/?compose=image', label: 'New photo note', icon: ImageIcon },
] as const;

/**
 * Mobile-only bottom quick-action toolbar and floating '+' action button matching mobile Google Keep.
 */
export function MobileBottomBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 md:hidden">
      {/* Floating '+' Create Button */}
      <div className="pointer-events-none flex justify-end px-4 pb-3">
        <Link
          href="/?compose=note"
          aria-label="Create note"
          title="Create note"
          className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-keep-border bg-keep-elevated text-keep-text shadow-keep-fab transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
        >
          <Plus className="h-7 w-7 text-keep-accent" strokeWidth={2.5} />
        </Link>
      </div>

      {/* Bottom Action Bar */}
      <nav
        aria-label="Quick note actions"
        className="flex h-14 items-center gap-1 border-t border-keep-border bg-keep-elevated/95 px-2 backdrop-blur-sm"
      >
        {QUICK_ACTIONS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={label}
            title={label}
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
          >
            <Icon className="h-5 w-5" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
