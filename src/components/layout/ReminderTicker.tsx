'use client';

import { useEffect } from 'react';
import { listDueForNotification, markNotified } from '@/lib/db/repositories/reminderRepository';

const POLL_INTERVAL_MS = 30000;

/**
 * Background ticker that polls for due reminders and fires browser
 * notifications. Runs on every page so reminders fire regardless of view.
 */
export function ReminderTicker() {
  useEffect(() => {
    let permissionRequested = false;

    async function tick() {
      if (!permissionRequested) {
        if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
          await Notification.requestPermission();
        }
        permissionRequested = true;
      }

      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
        return;
      }

      try {
        const due = await listDueForNotification();
        for (const reminder of due) {
          new Notification('Keep Reminder', {
            body: 'A note reminder is due.',
            icon: '/icons/keep-icon.svg',
            tag: `reminder-${reminder.id}`,
          });
          await markNotified(reminder.id);
        }
      } catch {
        // Silently ignore ticker errors (offline, DB locked, etc.)
      }
    }

    tick();
    const timer = setInterval(tick, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  return null;
}
