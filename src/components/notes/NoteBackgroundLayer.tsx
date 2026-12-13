import React from 'react';
import {
  Camera,
  Cake,
  Compass,
  FileText,
  Film,
  MapPin,
  Music,
  ShoppingBasket,
  Utensils,
} from 'lucide-react';
import type { NoteBackgroundKey } from '@/lib/constants/backgrounds';
import { cn } from '@/lib/utils/cn';

const BACKGROUND_ICONS: Record<
  NoteBackgroundKey,
  { icon: React.ComponentType<{ className?: string }>; tintClass: string }
> = {
  groceries: { icon: ShoppingBasket, tintClass: 'text-emerald-600/20 dark:text-emerald-300/20' },
  food: { icon: Utensils, tintClass: 'text-rose-600/20 dark:text-rose-300/20' },
  music: { icon: Music, tintClass: 'text-purple-600/20 dark:text-purple-300/20' },
  recipes: { icon: Camera, tintClass: 'text-orange-600/20 dark:text-orange-300/20' },
  notes: { icon: FileText, tintClass: 'text-amber-600/20 dark:text-amber-300/20' },
  places: { icon: MapPin, tintClass: 'text-blue-600/20 dark:text-blue-300/20' },
  travel: { icon: Compass, tintClass: 'text-cyan-600/20 dark:text-cyan-300/20' },
  video: { icon: Film, tintClass: 'text-pink-600/20 dark:text-pink-300/20' },
  celebration: { icon: Cake, tintClass: 'text-fuchsia-600/20 dark:text-fuchsia-300/20' },
};

interface NoteBackgroundLayerProps {
  background: string | null | undefined;
}

/**
 * Renders a subtle, non-interactive Keep-style theme illustration watermark in the note surface.
 */
export function NoteBackgroundLayer({ background }: NoteBackgroundLayerProps) {
  if (!background || !(background in BACKGROUND_ICONS)) return null;

  const entry = BACKGROUND_ICONS[background as NoteBackgroundKey];
  const Icon = entry.icon;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] select-none"
    >
      {/* Soft diagonal wash */}
      <div
        className={cn(
          'absolute -bottom-8 -right-8 h-36 w-36 rounded-full bg-current opacity-[0.07]',
          entry.tintClass
        )}
      />
      <Icon
        className={cn(
          'absolute bottom-2 right-3 h-24 w-24 stroke-[1.25] transition-transform',
          entry.tintClass
        )}
      />
    </div>
  );
}
