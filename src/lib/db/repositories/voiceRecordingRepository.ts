import { createId, db, LOCAL_USER_ID, nowIso } from '@/lib/db/dexie';
import { enqueueOutbox } from '@/lib/db/outbox';
import type { VoiceRecording } from '@/types/domain';

const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

/**
 * Stores an audio Blob in the local_blobs table and returns its id.
 */
async function storeAudioBlob(blob: Blob, mimeType: string): Promise<string> {
  const id = createId();
  await db.local_blobs.put({
    id,
    mime_type: mimeType,
    blob,
    uploaded: false,
  });
  await enqueueOutbox('local_blobs', id, 'upsert', {
    id,
    mime_type: mimeType,
    uploaded: false,
  });
  return id;
}

/**
 * Input for creating a voice recording.
 */
export interface CreateVoiceRecordingInput {
  noteId: string;
  file: File;
  durationSeconds: number;
}

/**
 * Creates a voice recording for a note: stores the audio blob, records the
 * voice_recording row, and enqueues outbox mutations.
 */
export async function createVoiceRecording(
  input: CreateVoiceRecordingInput
): Promise<VoiceRecording> {
  const { noteId, file, durationSeconds } = input;
  const timestamp = nowIso();
  const recordingId = createId();

  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    throw new Error(`Audio too large (max ${MAX_AUDIO_SIZE_BYTES / 1024 / 1024} MB).`);
  }

  const blob = file.slice(0, file.size, file.type);
  const localBlobId = await storeAudioBlob(blob, file.type);

  const recording: VoiceRecording = {
    id: recordingId,
    note_id: noteId,
    user_id: LOCAL_USER_ID,
    file_name: file.name,
    mime_type: file.type,
    file_size: file.size,
    local_blob_id: localBlobId,
    duration_seconds: Math.round(durationSeconds),
    uploaded: false,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  await db.transaction('rw', db.voice_recordings, db.local_blobs, db.sync_outbox, async () => {
    await db.voice_recordings.put(recording);
    await enqueueOutbox('voice_recordings', recording.id, 'upsert', { ...recording });
  });

  return recording;
}

/**
 * Lists active (non-deleted) voice recordings for a note, ordered by created_at.
 */
export async function getVoiceRecordingsByNoteId(
  noteId: string
): Promise<VoiceRecording[]> {
  const recordings = await db.voice_recordings
    .where('note_id')
    .equals(noteId)
    .toArray();
  return recordings
    .filter((r) => !r.deleted_at)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/**
 * Returns a single active voice recording by ID.
 */
export async function getVoiceRecordingById(
  id: string
): Promise<VoiceRecording | undefined> {
  const recording = await db.voice_recordings.get(id);
  if (!recording || recording.deleted_at) return undefined;
  return recording;
}

/**
 * Returns the audio blob data for a stored blob id.
 */
export async function getAudioBlob(blobId: string): Promise<Blob | null> {
  const entry = await db.local_blobs.get(blobId);
  if (!entry) return null;
  return entry.blob ?? null;
}

/**
 * Soft-deletes a voice recording and marks its blob as deleted.
 */
export async function deleteVoiceRecording(recordingId: string): Promise<void> {
  await db.transaction('rw', db.voice_recordings, db.local_blobs, db.sync_outbox, async () => {
    const recording = await db.voice_recordings.get(recordingId);
    if (!recording || recording.deleted_at) return;

    const timestamp = nowIso();
    const deleted: VoiceRecording = {
      ...recording,
      deleted_at: timestamp,
      updated_at: timestamp,
    };
    await db.voice_recordings.put(deleted);
    await enqueueOutbox('voice_recordings', recordingId, 'delete', { ...deleted });

    await db.local_blobs.update(recording.local_blob_id, { uploaded: false });
  });
}

/**
 * Marks a voice recording as uploaded (synced to cloud storage).
 */
export async function markVoiceRecordingUploaded(recordingId: string): Promise<void> {
  await db.transaction('rw', db.voice_recordings, db.local_blobs, async () => {
    const recording = await db.voice_recordings.get(recordingId);
    if (!recording || recording.deleted_at) return;

    const updated: VoiceRecording = {
      ...recording,
      uploaded: true,
      updated_at: nowIso(),
    };
    await db.voice_recordings.put(updated);
    await db.local_blobs.update(recording.local_blob_id, { uploaded: true });
  });
}
