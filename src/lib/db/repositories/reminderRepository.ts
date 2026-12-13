import { createId, db, LOCAL_USER_ID, nowIso } from '@/lib/db/dexie';
import { enqueueOutbox } from '@/lib/db/outbox';
import type { Note, Reminder } from '@/types/domain';

/**
 * Updates the parent note's `updated_at` and `reminder_at` so it surfaces
 * correctly in lists and cards.
 */
async function touchParentNote(
  noteId: string,
  timestamp: string,
  reminderAt: string | null = null
): Promise<void> {
  const note = await db.notes.get(noteId);
  if (!note || note.deleted_at) return;
  const updated: Note = {
    ...note,
    updated_at: timestamp,
    reminder_at: reminderAt ?? note.reminder_at,
  };
  await db.notes.put(updated);
  await enqueueOutbox('notes', noteId, 'upsert', { ...updated });
}

/**
 * Creates a reminder for a note and links it via the note's `reminder_at`.
 */
export async function createReminder(
  noteId: string,
  scheduledAt: string
): Promise<Reminder> {
  const timestamp = nowIso();
  const reminderId = createId();

  const reminder: Reminder = {
    id: reminderId,
    note_id: noteId,
    user_id: LOCAL_USER_ID,
    scheduled_at: scheduledAt,
    is_completed: false,
    notified_at: null,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  await db.transaction('rw', db.notes, db.reminders, db.sync_outbox, async () => {
    await db.reminders.put(reminder);
    await enqueueOutbox('reminders', reminder.id, 'upsert', { ...reminder });
    await touchParentNote(noteId, timestamp, scheduledAt);
  });

  return reminder;
}

/**
 * Returns the active (non-deleted, non-completed) reminder for a note, if any.
 */
export async function getReminderByNoteId(
  noteId: string
): Promise<Reminder | undefined> {
  const reminders = await db.reminders
    .where('note_id')
    .equals(noteId)
    .filter((r) => r.user_id === LOCAL_USER_ID)
    .toArray();
  const active = reminders.filter(
    (r) => !r.deleted_at && !r.is_completed
  );
  return active.sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0];
}

/**
 * Updates a reminder's scheduled time or completed status.
 */
export async function updateReminder(
  reminderId: string,
  patch: Partial<Pick<Reminder, 'scheduled_at' | 'is_completed'>>
): Promise<Reminder | null> {
  let updated: Reminder | null = null;

  await db.transaction('rw', db.notes, db.reminders, db.sync_outbox, async () => {
    const existing = await db.reminders.get(reminderId);
    if (!existing || existing.deleted_at || existing.user_id !== LOCAL_USER_ID) return;

    const nextScheduled =
      patch.scheduled_at !== undefined ? patch.scheduled_at : existing.scheduled_at;
    const nextCompleted =
      patch.is_completed !== undefined ? patch.is_completed : existing.is_completed;

    if (
      nextScheduled === existing.scheduled_at &&
      nextCompleted === existing.is_completed
    ) {
      updated = existing;
      return;
    }

    const timestamp = nowIso();
    updated = {
      ...existing,
      scheduled_at: nextScheduled,
      is_completed: nextCompleted,
      updated_at: timestamp,
    };

    await db.reminders.put(updated);
    await enqueueOutbox('reminders', reminderId, 'upsert', { ...updated });
    await touchParentNote(existing.note_id, timestamp, nextScheduled);
  });

  return updated;
}

/**
 * Soft-deletes a reminder and clears the parent note's `reminder_at` if it was the only one.
 */
export async function deleteReminder(reminderId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.reminders, db.sync_outbox, async () => {
    const existing = await db.reminders.get(reminderId);
    if (!existing || existing.deleted_at || existing.user_id !== LOCAL_USER_ID) return;

    const timestamp = nowIso();
    const deleted: Reminder = {
      ...existing,
      deleted_at: timestamp,
      updated_at: timestamp,
    };

    await db.reminders.put(deleted);
    await enqueueOutbox('reminders', reminderId, 'delete', { ...deleted });

    // Clear reminder_at on the parent note if no other active reminder exists.
    const remaining = await db.reminders
      .where('note_id')
      .equals(existing.note_id)
      .toArray();
    const hasActive = remaining.some((r) => !r.deleted_at && !r.is_completed);
    if (!hasActive) {
      const note = await db.notes.get(existing.note_id);
      if (note && !note.deleted_at) {
        const cleared: Note = { ...note, reminder_at: null, updated_at: timestamp };
        await db.notes.put(cleared);
        await enqueueOutbox('notes', existing.note_id, 'upsert', { ...cleared });
      }
    }
  });
}

/**
 * Marks a reminder as notified (fired). Does not delete it so the user can
 * still see it as "fired" in the reminders list.
 */
export async function markNotified(reminderId: string): Promise<void> {
  await db.transaction('rw', db.reminders, db.sync_outbox, async () => {
    const existing = await db.reminders.get(reminderId);
    if (
      !existing ||
      existing.deleted_at ||
      existing.notified_at ||
      existing.user_id !== LOCAL_USER_ID
    )
      return;

    const timestamp = nowIso();
    const updated: Reminder = {
      ...existing,
      notified_at: timestamp,
      updated_at: timestamp,
    };

    await db.reminders.put(updated);
    await enqueueOutbox('reminders', reminderId, 'upsert', { ...updated });
  });
}

/**
 * Marks a reminder as completed (user dismissed / snoozed-done).
 */
export async function completeReminder(reminderId: string): Promise<void> {
  await updateReminder(reminderId, { is_completed: true });
}

/**
 * Lists all active reminders ordered by `scheduled_at` ascending.
 */
export async function listReminders(): Promise<Reminder[]> {
  const reminders = await db.reminders
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return reminders
    .filter((r) => !r.deleted_at)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
}

/**
 * Lists reminders scheduled at or after now (upcoming).
 */
export async function listUpcomingReminders(): Promise<Reminder[]> {
  const now = new Date().toISOString();
  const reminders = await db.reminders
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return reminders
    .filter(
      (r) =>
        !r.deleted_at &&
        !r.is_completed &&
        r.scheduled_at >= now
    )
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
}

/**
 * Lists reminders scheduled before now that are not completed (due / overdue).
 */
export async function listPastReminders(): Promise<Reminder[]> {
  const now = new Date().toISOString();
  const reminders = await db.reminders
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return reminders
    .filter(
      (r) =>
        !r.deleted_at &&
        !r.is_completed &&
        r.scheduled_at < now
    )
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
}

/**
 * Returns reminders whose scheduled time has arrived and have not been notified yet.
 * Used by the notification ticker.
 */
export async function listDueForNotification(): Promise<Reminder[]> {
  const now = new Date().toISOString();
  const reminders = await db.reminders
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return reminders.filter(
    (r) =>
      !r.deleted_at &&
      !r.is_completed &&
      !r.notified_at &&
      r.scheduled_at <= now
  );
}
