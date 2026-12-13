'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';

const TOAST_DURATION_MS = 6000;

/**
 * Bottom-left Keep snackbar supporting undoable actions and timed auto-dismissal.
 */
export function ToastBar() {
  const toast = useUIStore((s) => s.toast);
  const dismissToast = useUIStore((s) => s.dismissToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      dismissToast();
    }, TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast, dismissToast]);

  if (!toast) return null;

  const handleAction = async () => {
    const action = toast.onAction;
    dismissToast();
    if (action) {
      await action();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 right-4 z-50 flex max-w-[400px] items-center justify-between gap-4 rounded-lg bg-[#323232] px-4 py-3 text-sm text-[#e8eaed] shadow-keep-elevated sm:right-auto md:bottom-6 md:left-6"
    >
      <span className="truncate">{toast.message}</span>

      <div className="flex shrink-0 items-center gap-2">
        {toast.actionLabel && toast.onAction ? (
          <button
            type="button"
            onClick={handleAction}
            className="rounded px-2 py-1 text-xs font-semibold uppercase tracking-wide text-keep-accent transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
          >
            {toast.actionLabel}
          </button>
        ) : null}

        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={dismissToast}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
