'use client';

import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { listLabelsByNoteIds } from '@/lib/db/repositories/labelRepository';
import type { Label, Note } from '@/types/domain';

/**
 * Batch-subscribes to active labels grouped by `note_id` for all notes in a view.
 */
export function useNoteLabelsMap(
  notes: Note[] | undefined
): Record<string, Label[]> {
  const noteIdsKey = useMemo(
    () => (notes ?? []).map((n) => n.id).join(','),
    [notes]
  );

  const labelsByNoteId = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !noteIdsKey) return {};
    return listLabelsByNoteIds(noteIdsKey.split(','));
  }, [noteIdsKey]);

  return labelsByNoteId ?? {};
}
