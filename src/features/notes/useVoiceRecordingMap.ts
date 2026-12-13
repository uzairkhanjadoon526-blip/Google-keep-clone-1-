'use client';

import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getVoiceRecordingsByNoteId } from '@/lib/db/repositories/voiceRecordingRepository';
import type { Note, VoiceRecording } from '@/types/domain';

/**
 * Batch-subscribes to voice recordings grouped by `note_id` for all notes in a view.
 */
export function useVoiceRecordingMap(
  notes: Note[] | undefined
): Record<string, VoiceRecording[]> {
  const noteIdsKey = useMemo(
    () => (notes ?? []).map((n) => n.id).join(','),
    [notes]
  );

  const voiceRecordingsByNoteId = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !noteIdsKey) return {};
    const result: Record<string, VoiceRecording[]> = {};
    await Promise.all(
      noteIdsKey.split(',').map(async (noteId) => {
        const recordings = await getVoiceRecordingsByNoteId(noteId);
        if (recordings.length > 0) {
          result[noteId] = recordings;
        }
      })
    );
    return result;
  }, [noteIdsKey]);

  return voiceRecordingsByNoteId ?? {};
}
