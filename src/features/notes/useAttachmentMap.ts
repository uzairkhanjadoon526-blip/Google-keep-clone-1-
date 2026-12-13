'use client';

import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getAttachmentsByNoteId } from '@/lib/db/repositories/attachmentRepository';
import type { Attachment, Note } from '@/types/domain';

/**
 * Batch-subscribes to attachments grouped by `note_id` for all notes in a view.
 */
export function useAttachmentMap(
  notes: Note[] | undefined
): Record<string, Attachment[]> {
  const noteIdsKey = useMemo(
    () => (notes ?? []).map((n) => n.id).join(','),
    [notes]
  );

  const attachmentsByNoteId = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !noteIdsKey) return {};
    const result: Record<string, Attachment[]> = {};
    await Promise.all(
      noteIdsKey.split(',').map(async (noteId) => {
        const attachments = await getAttachmentsByNoteId(noteId);
        if (attachments.length > 0) {
          result[noteId] = attachments;
        }
      })
    );
    return result;
  }, [noteIdsKey]);

  return attachmentsByNoteId ?? {};
}
