import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface EmptyStateProps {
  icon: LucideIcon;
  message: string;
  submessage?: string;
  className?: string;
}

/**
 * Centered Google Keep-style empty state shown when a view has no matching notes.
 */
export function EmptyState({ icon: Icon, message, submessage, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex min-h-[52vh] flex-col items-center justify-center px-6 text-center select-none',
        className
      )}
    >
      <Icon
        className="mb-5 h-24 w-24 stroke-[1.25] text-keep-text-muted/45"
        aria-hidden="true"
      />
      <p className="text-[22px] font-normal tracking-tight text-keep-text-secondary">
        {message}
      </p>
      {submessage ? (
        <p className="mt-2 max-w-md text-sm text-keep-text-muted">{submessage}</p>
      ) : null}
    </div>
  );
}
