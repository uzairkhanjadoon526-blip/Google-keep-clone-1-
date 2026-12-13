'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckSquare, Plus, Search, Square } from 'lucide-react';
import { createLabel, listLabels } from '@/lib/db/repositories/labelRepository';

interface LabelPickerPopoverProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  selectedLabelIds: string[];
  onToggleLabel: (labelId: string, nextChecked: boolean) => Promise<void> | void;
  onClose: () => void;
}

const POPOVER_WIDTH = 240;
const POPOVER_EST_HEIGHT = 260;

/**
 * Viewport-safe portal popover for toggling labels on a note or creating new labels inline.
 */
export function LabelPickerPopover({
  isOpen,
  anchorEl,
  selectedLabelIds,
  onToggleLabel,
  onClose,
}: LabelPickerPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const labels = useLiveQuery(async () => {
    if (typeof window === 'undefined') return [];
    return listLabels();
  }, []);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      const frame = window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || !anchorEl) return;

    const updatePosition = () => {
      const rect = anchorEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const spaceBelow = vh - rect.bottom;
      const top =
        spaceBelow >= POPOVER_EST_HEIGHT + 16 || rect.top < POPOVER_EST_HEIGHT + 16
          ? Math.min(vh - POPOVER_EST_HEIGHT - 12, rect.bottom + 8)
          : Math.max(12, rect.top - POPOVER_EST_HEIGHT - 8);

      const left = Math.max(12, Math.min(vw - POPOVER_WIDTH - 12, rect.left));
      setCoords({ top, left });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, anchorEl]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (popoverRef.current?.contains(target) || anchorEl?.contains(target)) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, anchorEl, onClose]);

  const allLabels = useMemo(() => labels ?? [], [labels]);
  const trimmedQuery = query.trim();

  const filteredLabels = useMemo(() => {
    if (!trimmedQuery) return allLabels;
    const lower = trimmedQuery.toLowerCase();
    return allLabels.filter((l) => l.name.toLowerCase().includes(lower));
  }, [allLabels, trimmedQuery]);

  const exactMatchExists = useMemo(
    () =>
      trimmedQuery.length > 0 &&
      allLabels.some((l) => l.name.toLowerCase() === trimmedQuery.toLowerCase()),
    [allLabels, trimmedQuery]
  );

  const handleCreateAndAttach = async () => {
    if (!trimmedQuery) return;
    const { label } = await createLabel(trimmedQuery);
    await onToggleLabel(label.id, true);
    setQuery('');
  };

  if (!isOpen || !anchorEl || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popoverRef}
      data-keep-popover="true"
      role="dialog"
      aria-label="Label note"
      style={{ top: coords.top, left: coords.left, width: POPOVER_WIDTH }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed z-50 rounded-xl border border-keep-border bg-keep-elevated py-2.5 shadow-keep-elevated"
    >
      <p className="px-3 pb-2 text-sm font-medium text-keep-text">Label note</p>

      <div className="mx-3 mb-2 flex items-center gap-1.5 border-b border-keep-border/70 pb-1.5">
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && trimmedQuery && !exactMatchExists) {
              e.preventDefault();
              void handleCreateAndAttach();
            }
          }}
          placeholder="Enter label name"
          aria-label="Search or create label"
          className="min-w-0 flex-1 bg-transparent text-xs text-keep-text placeholder:text-keep-text-muted focus:outline-none"
        />
        <Search className="h-3.5 w-3.5 shrink-0 text-keep-text-secondary" />
      </div>

      <div className="max-h-44 overflow-y-auto px-1">
        {filteredLabels.map((label) => {
          const isChecked = selectedLabelIds.includes(label.id);
          return (
            <button
              key={label.id}
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              onClick={() => void onToggleLabel(label.id, !isChecked)}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
            >
              {isChecked ? (
                <CheckSquare className="h-4 w-4 shrink-0 text-keep-text" />
              ) : (
                <Square className="h-4 w-4 shrink-0 text-keep-text-secondary" />
              )}
              <span className="truncate">{label.name}</span>
            </button>
          );
        })}

        {filteredLabels.length === 0 && !trimmedQuery ? (
          <p className="px-2.5 py-2 text-xs text-keep-text-muted">No labels yet</p>
        ) : null}
      </div>

      {trimmedQuery && !exactMatchExists ? (
        <button
          type="button"
          onClick={() => void handleCreateAndAttach()}
          className="mt-1 flex w-full items-center gap-2 border-t border-keep-border/70 px-3 pt-2 text-left text-xs font-medium text-keep-text transition-colors hover:bg-keep-hover"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="truncate">Create &ldquo;{trimmedQuery}&rdquo;</span>
        </button>
      ) : null}
    </div>,
    document.body
  );
}
