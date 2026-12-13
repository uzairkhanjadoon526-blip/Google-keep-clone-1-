'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { useUIStore } from '@/stores/uiStore';

const SHORTCUTS = [
  { keys: ['/'], description: 'Focus search bar' },
  { keys: ['c'], description: 'Compose a new note' },
  { keys: ['l'], description: 'Compose a new list' },
  { keys: ['j'], description: 'Move focus to next note' },
  { keys: ['k'], description: 'Move focus to previous note' },
  { keys: ['Esc'], description: 'Close editor, picker, or clear selection' },
  { keys: ['?'], description: 'Show keyboard shortcuts' },
] as const;

/**
 * Keyboard shortcuts cheatsheet modal matching Google Keep shortcuts.
 */
export function ShortcutsModal() {
  const isOpen = useUIStore((s) => s.isShortcutsOpen);
  const close = useUIStore((s) => s.closeShortcutsModal);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, close]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-[420px] rounded-xl border border-keep-border bg-keep-elevated p-5 shadow-keep-elevated">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-medium text-keep-text">Keyboard shortcuts</h2>
          <IconButton label="Close shortcuts" size="sm" onClick={close}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <ul className="divide-y divide-keep-border/60">
          {SHORTCUTS.map((item) => (
            <li
              key={item.description}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <span className="text-keep-text-secondary">{item.description}</span>
              <div className="flex items-center gap-1">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="min-w-[26px] rounded border border-keep-border bg-keep-search px-1.5 py-0.5 text-center font-mono text-xs font-medium text-keep-text"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
