'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils/cn';

interface AutoGrowTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  value: string;
  onValueChange: (value: string) => void;
}

/**
 * Auto-resizing textarea that expands vertically to fit its content without inner scrollbars.
 */
export const AutoGrowTextarea = React.forwardRef<HTMLTextAreaElement, AutoGrowTextareaProps>(
  ({ value, onValueChange, className, rows = 1, ...props }, forwardedRef) => {
    const innerRef = useRef<HTMLTextAreaElement | null>(null);

    const assignRef = useCallback(
      (node: HTMLTextAreaElement | null) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );

    const resize = useCallback(() => {
      const el = innerRef.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }, []);

    useEffect(() => {
      resize();
    }, [value, resize]);

    return (
      <textarea
        ref={assignRef}
        rows={rows}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className={cn('w-full resize-none overflow-hidden bg-transparent focus:outline-none', className)}
        {...props}
      />
    );
  }
);

AutoGrowTextarea.displayName = 'AutoGrowTextarea';
