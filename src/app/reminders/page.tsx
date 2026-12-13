'use client';

import React, { useCallback, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, Check, CheckSquare, Clock, X } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteModal } from '@/components/notes/NoteModal';
import { IconButton } from '@/components/ui/IconButton';
import {
  completeReminder,
  deleteReminder,
  listReminders,
} from '@/lib/db/repositories/reminderRepository';
import { listSearchableNotes } from '@/lib/db/repositories/noteRepository';
import { formatReminderTime, formatReminderRelative } from '@/lib/utils/dates';
import { useUIStore } from '@/stores/uiStore';
import type { Reminder } from '@/types/domain';

/**
 * Reminders page listing upcoming and past reminders with actions to
 * open the note, mark done, snooze, or delete the reminder.
 */
export default function RemindersPage() {
  const openNoteModal = useUIStore((s) => s.openNoteModal);

  const data = useLiveQuery(async () => {
    if (typeof window === 'undefined') return undefined;
    const [reminders, notes] = await Promise.all([
      listReminders(),
      listSearchableNotes(),
    ]);
    return { reminders, notes };
  }, []);

  const noteById = useMemo(() => {
    if (!data) return new Map<string, { title: string }>();
    return new Map(data.notes.map((n) => [n.id, { title: n.title }]));
  }, [data]);

  const reminders: Reminder[] = data ? data.reminders : [];
  const notesMap = noteById;

  const now = new Date().toISOString();
  const upcoming = reminders.filter(
    (r) => !r.deleted_at && !r.is_completed && r.scheduled_at >= now
  );
  const past = reminders.filter(
    (r) => !r.deleted_at && !r.is_completed && r.scheduled_at < now
  );
  const completed = reminders.filter(
    (r) => !r.deleted_at && r.is_completed
  );

  const handleOpenNote = useCallback(
    (noteId: string) => {
      openNoteModal(noteId);
    },
    [openNoteModal]
  );

  const handleMarkDone = useCallback(
    async (reminderId: string) => {
      await completeReminder(reminderId);
    },
    []
  );

  const handleDeleteReminder = useCallback(
    async (reminderId: string) => {
      await deleteReminder(reminderId);
    },
    []
  );

  const renderReminderRow = (reminder: Reminder) => {
    const entry = notesMap.get(reminder.note_id);
    const title = entry?.title ?? 'Untitled';
    return (
      <div
        key={reminder.id}
        className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-keep-border bg-keep-elevated hover:bg-keep-hover transition-colors"
      >
        <div
          onClick={() => void handleOpenNote(reminder.note_id)}
          className="flex-1 cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-keep-text-secondary" />
            <span className="text-sm text-keep-text truncate">{title}</span>
          </div>
          <span className="text-xs text-keep-text-muted">
            {formatReminderTime(reminder.scheduled_at)} ·
            {formatReminderRelative(reminder.scheduled_at)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <IconButton
            label="Mark done"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              void handleMarkDone(reminder.id);
            }}
          >
            <Check className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton
            label="Delete reminder"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              void handleDeleteReminder(reminder.id);
            }}
          >
            <X className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>
    );
  };

  if (data === undefined) {
    return (
      <div className="py-16 text-center text-sm text-keep-text-muted">
        Loading reminders…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <NoteModal />

      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium text-keep-text">Reminders</h2>
      </div>

      {upcoming.length > 0 ? (
        <section>
          <h3 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Upcoming
          </h3>
          <div className="flex flex-col gap-2">{upcoming.map(renderReminderRow)}</div>
        </section>
      ) : (
        <EmptyState
          icon={Clock}
          message="No upcoming reminders"
          submessage="Set a reminder on any note to see it here."
          className="min-h-[30vh]"
        />
      )}

      {past.length > 0 ? (
        <section className="mt-4">
          <h3 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Due
          </h3>
          <div className="flex flex-col gap-2">{past.map(renderReminderRow)}</div>
        </section>
      ) : null}

      {completed.length > 0 && upcoming.length === 0 && past.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          message="No active reminders"
          submessage="All reminders are marked done. Set a new reminder on any note."
          className="min-h-[30vh]"
        />
      ) : null}

      {reminders.length === 0 ? (
        <EmptyState
          icon={Bell}
          message="No reminders yet"
          submessage="Open a note and set a reminder to get notified."
          className="min-h-[30vh]"
        />
      ) : null}
    </div>
  );
}
