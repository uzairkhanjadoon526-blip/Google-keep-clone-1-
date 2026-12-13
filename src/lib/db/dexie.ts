import Dexie, { type Table } from 'dexie';
import type {
  Attachment,
  ChecklistItem,
  Label,
  LocalBlobEntry,
  Note,
  NoteLabel,
  Reminder,
  SyncMetaEntry,
  SyncOutboxEntry,
  VoiceRecording,
} from '@/types/domain';

export let LOCAL_USER_ID = 'local';

/**
 * Sets the current user ID used for all new local records.
 * Called after Supabase auth login/signup.
 */
export function setCurrentUserId(userId: string): void {
  LOCAL_USER_ID = userId;
}

class KeepDatabase extends Dexie {
  notes!: Table<Note, string>;
  checklist_items!: Table<ChecklistItem, string>;
  labels!: Table<Label, string>;
  note_labels!: Table<NoteLabel, [string, string]>;
  reminders!: Table<Reminder, string>;
  attachments!: Table<Attachment, string>;
  voice_recordings!: Table<VoiceRecording, string>;
  sync_outbox!: Table<SyncOutboxEntry, number>;
  sync_meta!: Table<SyncMetaEntry, string>;
  local_blobs!: Table<LocalBlobEntry, string>;

  constructor() {
    super('google-keep-clone-db');

    this.version(1).stores({
      notes:
        'id, user_id, type, is_pinned, is_archived, is_trashed, sort_order, updated_at, deleted_at',
      sync_outbox: '++id, table_name, record_id, created_at',
      sync_meta: 'key',
      local_blobs: 'id, uploaded',
    });

    this.version(2).stores({
      notes:
        'id, user_id, type, is_pinned, is_archived, is_trashed, sort_order, updated_at, deleted_at',
      checklist_items:
        'id, note_id, user_id, is_checked, sort_order, updated_at, deleted_at, [note_id+sort_order]',
      sync_outbox: '++id, table_name, record_id, created_at',
      sync_meta: 'key',
      local_blobs: 'id, uploaded',
    });

    this.version(3).stores({
      notes:
        'id, user_id, type, is_pinned, is_archived, is_trashed, sort_order, updated_at, deleted_at',
      checklist_items:
        'id, note_id, user_id, is_checked, sort_order, updated_at, deleted_at, [note_id+sort_order]',
      labels: 'id, user_id, name, updated_at, deleted_at',
      note_labels: '[note_id+label_id], note_id, label_id, user_id, deleted_at',
      sync_outbox: '++id, table_name, record_id, created_at',
      sync_meta: 'key',
      local_blobs: 'id, uploaded',
    });

    this.version(4).stores({
      notes:
        'id, user_id, type, is_pinned, is_archived, is_trashed, reminder_at, sort_order, updated_at, deleted_at',
      checklist_items:
        'id, note_id, user_id, is_checked, sort_order, updated_at, deleted_at, [note_id+sort_order]',
      labels: 'id, user_id, name, updated_at, deleted_at',
      note_labels: '[note_id+label_id], note_id, label_id, user_id, deleted_at',
      reminders:
        'id, note_id, user_id, scheduled_at, is_completed, notified_at, updated_at, deleted_at, [note_id+scheduled_at]',
      attachments:
        'id, note_id, user_id, file_type, uploaded, created_at, updated_at, deleted_at, [note_id+created_at]',
      sync_outbox: '++id, table_name, record_id, created_at',
      sync_meta: 'key',
      local_blobs: 'id, uploaded',
    });

    this.version(5).stores({
      notes:
        'id, user_id, type, is_pinned, is_archived, is_trashed, reminder_at, sort_order, updated_at, deleted_at',
      checklist_items:
        'id, note_id, user_id, is_checked, sort_order, updated_at, deleted_at, [note_id+sort_order]',
      labels: 'id, user_id, name, updated_at, deleted_at',
      note_labels: '[note_id+label_id], note_id, label_id, user_id, deleted_at',
      reminders:
        'id, note_id, user_id, scheduled_at, is_completed, notified_at, updated_at, deleted_at, [note_id+scheduled_at]',
      attachments:
        'id, note_id, user_id, file_type, uploaded, created_at, updated_at, deleted_at, [note_id+created_at]',
      voice_recordings:
        'id, note_id, user_id, mime_type, uploaded, created_at, updated_at, deleted_at, [note_id+created_at]',
      sync_outbox: '++id, table_name, record_id, created_at',
      sync_meta: 'key',
      local_blobs: 'id, uploaded',
    });
  }
}

export const db = new KeepDatabase();

/**
 * Returns the current UTC ISO-8601 timestamp.
 */
export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Generates a RFC-4122 v4 UUID suitable for client-side primary keys.
 */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
