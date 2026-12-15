'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BellOff, Clock, X } from 'lucide-react';
import { formatReminderTime } from '@/lib/utils/dates';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/utils/cn';

interface ReminderPickerProps {
  reminderAt: string | null;
  onSetReminder: (scheduledAt: string | null) => void;
  className?: string;
}

/**
 * Reusable reminder date/time picker. Shows the currently set reminder time
 * with quick options (None, Today, Tomorrow) plus a datetime-local input for
 * custom scheduling.
 */
export function ReminderPicker({
  reminderAt,
  onSetReminder,
  className,
}: ReminderPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Keep the custom input in sync with the current reminder (local time for input).
  useEffect(() => {
    if (reminderAt) {
      const d = new Date(reminderAt);
      // Convert to local ISO string without timezone offset for the input.
      const local = new Date(
        d.getTime() - d.getTimezoneOffset() * 60 * 1000
      );
      setCustomValue(local.toISOString().slice(0, 16));
    } else {
      setCustomValue('');
    }
  }, [reminderAt]);

  const handleClear = () => {
    setIsOpen(false);
    onSetReminder(null);
  };

  const handleToday = () => {
    const d = new Date();
    d.setHours(d.getHours() + 1);
    d.setMinutes(0, 0, 0);
    setIsOpen(false);
    onSetReminder(d.toISOString());
  };

  const handleTomorrow = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    setIsOpen(false);
    onSetReminder(d.toISOString());
  };

  const handleCustom = () => {
    if (!customValue) {
      handleClear();
      return;
    }
    // Interpret the local datetime as UTC ISO for storage.
    const d = new Date(customValue);
    if (Number.isNaN(d.getTime())) return;
    setIsOpen(false);
    onSetReminder(d.toISOString());
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomValue(e.target.value);
  };

  const handlePickerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const formatted = reminderAt ? formatReminderTime(reminderAt) : null;
  // Compute `now` at render time so the `datetime-local` min attribute stays
  // current across days and sessions instead of going stale at module load.
  const nowMin = new Date().toISOString().slice(0, 16);

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <button
        type="button"
        aria-label={reminderAt ? 'Edit reminder' : 'Set reminder'}
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full text-keep-text-secondary transition-colors',
          'hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
          reminderAt && 'text-blue-600 dark:text-blue-400'
        )}
      >
        {reminderAt ? (
          <Clock className="h-4 w-4" />
        ) : (
          <BellOff className="h-4 w-4" />
        )}
      </button>

      {isOpen ? (
        <div
          className="z-50 flex flex-col gap-1 rounded-lg border border-keep-border bg-keep-elevated p-2 animate-in fade-in slide-in-from-top-2 duration-200"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={handlePickerKeyDown}
        >
          <div className="flex items-center justify-between px-2 pb-1">
            <span className="text-xs font-medium text-keep-text-secondary">
              Remind me
            </span>
            <IconButton
              label="Close reminder picker"
              size="sm"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-3.5 w-3.5" />
            </IconButton>
          </div>

          <div className="grid grid-cols-3 gap-1 px-2 pb-1">
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center justify-center gap-1.5 rounded-md bg-transparent px-2 py-1.5 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text"
            >
              <BellOff className="h-3.5 w-3.5 shrink-0" />
              <span>None</span>
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="flex items-center justify-center gap-1.5 rounded-md bg-transparent px-2 py-1.5 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Today</span>
            </button>
            <button
              type="button"
              onClick={handleTomorrow}
              className="flex items-center justify-center gap-1.5 rounded-md bg-transparent px-2 py-1.5 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Tomorrow</span>
            </button>
          </div>

          <div className="px-2 pb-1">
            <input
              ref={inputRef}
              type="datetime-local"
              value={customValue}
              onChange={handleInputChange}
              min={nowMin}
              aria-label="Custom reminder date and time"
              className="w-full rounded-md border border-keep-border bg-transparent px-2 py-1.5 text-xs text-keep-text focus:border-keep-text focus:outline-none"
            />
          </div>

          <div className="px-2 pt-1">
            <button
              type="button"
              onClick={handleCustom}
              className="flex w-full items-center justify-center rounded-md bg-transparent px-2 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 transition-colors hover:bg-blue-500/10 dark:hover:bg-blue-500/10"
            >
              Set custom time
            </button>
          </div>
        </div>
      ) : reminderAt ? (
        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full border border-blue-200/60 bg-blue-50/60 text-[11px] font-medium text-blue-700 dark:border-blue-900/30 dark:bg-blue-900/20 dark:text-blue-300">
          <Clock className="h-3 w-3 shrink-0" />
          <span>{formatted}</span>
        </span>
      ) : null}
    </div>
  );
}
