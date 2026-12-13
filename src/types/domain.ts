import type { NoteColorKey } from '@/lib/constants/colors';

export type NoteType = 'text' | 'checklist';

export interface Note {
  id: string;
  user_id: string;
  type: NoteType;
  title: string;
  content: string;
  color: NoteColorKey;
  background: string | null;
  is_pinned: boolean;
  is_archived: boolean;
  is_trashed: boolean;
  trashed_at: string | null;
  reminder_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Reminder {
  id: string;
  note_id: string;
  user_id: string;
  scheduled_at: string;
  is_completed: boolean;
  notified_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Label {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface NoteLabel {
  note_id: string;
  label_id: string;
  user_id: string;
  created_at: string;
  deleted_at: string | null;
}

export interface ChecklistItem {
  id: string;
  note_id: string;
  user_id: string;
  text: string;
  is_checked: boolean;
  indent_level: 0 | 1;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Label {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface NoteLabel {
  note_id: string;
  label_id: string;
  user_id: string;
  created_at: string;
  deleted_at: string | null;
}

export type SyncTableName =
  | 'notes'
  | 'checklist_items'
  | 'labels'
  | 'note_labels'
  | 'reminders'
  | 'attachments'
  | 'voice_recordings'
  | 'local_blobs';

export type SyncOperation = 'upsert' | 'delete';

export interface SyncOutboxEntry {
  id?: number;
  table_name: SyncTableName;
  record_id: string;
  operation: SyncOperation;
  payload: Record<string, unknown>;
  retry_count: number;
  last_error: string | null;
  created_at: string;
}

export interface SyncMetaEntry {
  key: string;
  value: string;
}

export interface LocalBlobEntry {
  id: string;
  mime_type: string;
  blob: Blob;
  uploaded: boolean;
}

export interface Attachment {
  id: string;
  note_id: string;
  user_id: string;
  file_type: string;
  file_name: string;
  file_size: number;
  local_blob_id: string;
  thumbnail_blob_id: string | null;
  uploaded: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface VoiceRecording {
  id: string;
  note_id: string;
  user_id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  local_blob_id: string;
  duration_seconds: number;
  uploaded: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
