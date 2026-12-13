'use client';

import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { listChecklistItemsByNoteIds } from '@/lib/db/repositories/checklistRepository';
import type { ChecklistItem, Note } from '@/types/domain';

/**
 * Batch-subscribes to checklist items for all checklist notes in a view.
 */
export function useChecklistMap(
  notes: Note[] | undefined
): Record<string, ChecklistItem[]> {
  const checklistIdsKey = useMemo(
    () =>
      (notes ?? [])
        .filter((n) => n.type === 'checklist')
        .map((n) => n.id)
        .join(','),
    [notes]
  );

  const checklistItemsByNoteId = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !checklistIdsKey) return {};
    return listChecklistItemsByNoteIds(checklistIdsKey.split(','));
  }, [checklistIdsKey]);

  return checklistItemsByNoteId ?? {};
}
