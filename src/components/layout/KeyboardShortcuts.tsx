'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUIStore } from '@/stores/uiStore';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

function focusCardByDelta(delta: 1 | -1): void {
  const cards = Array.from(
    document.querySelectorAll<HTMLElement>('main article[role="button"]')
  );
  if (cards.length === 0) return;

  const activeIndex = cards.indexOf(document.activeElement as HTMLElement);
  const nextIndex =
    activeIndex === -1
      ? delta === 1
        ? 0
        : cards.length - 1
      : Math.max(0, Math.min(cards.length - 1, activeIndex + delta));

  cards[nextIndex]?.focus();
  cards[nextIndex]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/**
 * Global Google Keep keyboard shortcut handler (/, c, l, j, k, ?).
 */
export function KeyboardShortcuts() {
  const router = useRouter();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      const state = useUIStore.getState();
      if (state.activeNoteId || state.isEditLabelsOpen) return;

      if (e.key === '/') {
        e.preventDefault();
        const searchInput = document.getElementById(
          'keep-global-search'
        ) as HTMLInputElement | null;
        if (searchInput) {
          searchInput.focus();
        } else {
          router.push('/search');
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        if (state.isShortcutsOpen) {
          state.closeShortcutsModal();
        } else {
          state.openShortcutsModal();
        }
        return;
      }

      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        router.push('/?compose=note');
        return;
      }

      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        router.push('/?compose=list');
        return;
      }

      if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        focusCardByDelta(1);
        return;
      }

      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        focusCardByDelta(-1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  return null;
}
