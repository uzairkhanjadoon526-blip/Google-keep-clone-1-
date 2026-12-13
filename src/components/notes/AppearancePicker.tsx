'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  Cake,
  Camera,
  Check,
  Compass,
  DropletOff,
  FileText,
  Film,
  MapPin,
  Music,
  ShoppingBasket,
  Utensils,
} from 'lucide-react';
import { NOTE_BACKGROUNDS, type NoteBackgroundKey } from '@/lib/constants/backgrounds';
import { NOTE_COLORS, type NoteColorKey } from '@/lib/constants/colors';
import { cn } from '@/lib/utils/cn';

const BACKGROUND_THUMB_ICONS: Record<
  NoteBackgroundKey,
  React.ComponentType<{ className?: string }>
> = {
  groceries: ShoppingBasket,
  food: Utensils,
  music: Music,
  recipes: Camera,
  notes: FileText,
  places: MapPin,
  travel: Compass,
  video: Film,
  celebration: Cake,
};

interface AppearancePickerProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  selectedColor: NoteColorKey;
  selectedBackground: string | null;
  onSelectColor: (color: NoteColorKey) => void;
  onSelectBackground: (background: string | null) => void;
  onClose: () => void;
}

const POPOVER_WIDTH = 296;
const POPOVER_EST_HEIGHT = 176;

/**
 * Viewport-safe portal popover for selecting Google Keep's 12 adaptive colors and 9 background themes.
 */
export function AppearancePicker({
  isOpen,
  anchorEl,
  selectedColor,
  selectedBackground,
  onSelectColor,
  onSelectBackground,
  onClose,
}: AppearancePickerProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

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
      if (
        popoverRef.current?.contains(target) ||
        anchorEl?.contains(target)
      ) {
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

  if (!isOpen || !anchorEl || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popoverRef}
      data-keep-popover="true"
      role="dialog"
      aria-label="Background options"
      style={{ top: coords.top, left: coords.left, width: POPOVER_WIDTH }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed z-50 rounded-xl border border-keep-border bg-keep-elevated p-3 shadow-keep-elevated"
    >
      {/* 12 Adaptive Colors */}
      <div className="mb-2.5 flex flex-wrap gap-1.5">
        {NOTE_COLORS.map((swatch) => {
          const isSelected = selectedColor === swatch.key;
          return (
            <button
              key={swatch.key}
              type="button"
              aria-label={`Color ${swatch.label}`}
              title={swatch.label}
              onClick={() => onSelectColor(swatch.key)}
              style={{ backgroundColor: swatch.cssVar }}
              className={cn(
                'relative flex h-7 w-7 items-center justify-center rounded-full border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
                isSelected
                  ? 'border-purple-600 ring-2 ring-purple-600/30 dark:border-purple-400'
                  : 'border-keep-border'
              )}
            >
              {swatch.key === 'default' && !isSelected ? (
                <DropletOff className="h-3.5 w-3.5 text-keep-text-secondary" />
              ) : null}
              {isSelected ? (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-purple-600 text-white dark:bg-purple-400 dark:text-black">
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="my-2 border-t border-keep-border/70" />

      {/* 9 Background Theme Illustrations */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-label="No background theme"
          title="No background"
          onClick={() => onSelectBackground(null)}
          className={cn(
            'relative flex h-8 w-8 items-center justify-center rounded-full border bg-keep-bg text-keep-text-secondary transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
            !selectedBackground
              ? 'border-purple-600 ring-2 ring-purple-600/30 dark:border-purple-400'
              : 'border-keep-border'
          )}
        >
          <Ban className="h-4 w-4" />
        </button>

        {NOTE_BACKGROUNDS.map((bg) => {
          const Icon = BACKGROUND_THUMB_ICONS[bg.key];
          const isSelected = selectedBackground === bg.key;
          return (
            <button
              key={bg.key}
              type="button"
              aria-label={`Background ${bg.label}`}
              title={bg.label}
              onClick={() => onSelectBackground(bg.key)}
              className={cn(
                'relative flex h-8 w-8 items-center justify-center rounded-full border bg-keep-search transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
                isSelected
                  ? 'border-purple-600 ring-2 ring-purple-600/30 dark:border-purple-400'
                  : 'border-keep-border'
              )}
            >
              <Icon className="h-4 w-4 text-keep-text" />
              {isSelected ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-purple-600 text-white dark:bg-purple-400 dark:text-black">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>,
    document.body
  );
}
