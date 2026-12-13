'use client';

import React from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import type { Label } from '@/types/domain';

interface LabelChipListProps {
  labels: Label[];
  maxVisible?: number;
  readOnly?: boolean;
  onNavigate?: () => void;
  onRemove?: (labelId: string) => void;
  className?: string;
}

/**
 * Displays Keep-style label pills with link navigation and optional quick-remove buttons.
 */
export function LabelChipList({
  labels,
  maxVisible,
  readOnly = false,
  onNavigate,
  onRemove,
  className,
}: LabelChipListProps) {
  if (labels.length === 0) return null;

  const visible = maxVisible ? labels.slice(0, maxVisible) : labels;
  const overflowCount = maxVisible ? Math.max(0, labels.length - maxVisible) : 0;

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {visible.map((label) => (
        <span
          key={label.id}
          className="group/chip inline-flex max-w-[160px] items-center gap-1 rounded-full bg-black/[0.07] px-2.5 py-0.5 text-[11px] font-medium text-keep-text dark:bg-white/[0.12]"
        >
          <Link
            href={`/label/${encodeURIComponent(label.id)}`}
            onClick={(e) => {
              e.stopPropagation();
              onNavigate?.();
            }}
            className="truncate hover:underline focus-visible:outline-none"
          >
            {label.name}
          </Link>

          {!readOnly && onRemove ? (
            <button
              type="button"
              aria-label={`Remove label ${label.name}`}
              title={`Remove label ${label.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(label.id);
              }}
              className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-keep-text-secondary transition-colors hover:bg-black/15 hover:text-keep-text dark:hover:bg-white/20"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          ) : null}
        </span>
      ))}

      {overflowCount > 0 ? (
        <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] font-medium text-keep-text-secondary dark:bg-white/[0.1]">
          +{overflowCount}
        </span>
      ) : null}
    </div>
  );
}
