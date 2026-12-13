'use client';

import React, { useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteComposer } from '@/components/notes/NoteComposer';
import { NoteGrid } from '@/components/notes/NoteGrid';
import { NoteModal } from '@/components/notes/NoteModal';
import { listChecklistItemsByNoteIds } from '@/lib/db/repositories/checklistRepository';
import { listActiveNotes } from '@/lib/db/repositories/noteRepository';

/**
 * Primary Keep Notes workspace subscribing reactively to IndexedDB active notes and checklist items.
 */
export function NotesWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const composeParam = searchParams.get('compose');
  const requestedMode =
    composeParam === 'note' || composeParam === 'list' ? composeParam : null;

  const notes = useLiveQuery(async () => {
    if (typeof window === 'undefined') return undefined;
    return listActiveNotes();
  }, []);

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

  const handleExpandHandled = useCallback(() => {
    router.replace('/', { scroll: false });
  }, [router]);

  return (
    <>
      <NoteComposer
        requestedMode={requestedMode}
        onExpandHandled={handleExpandHandled}
      />

      {notes === undefined ? (
        <div className="py-16 text-center text-sm text-keep-text-muted">Loading notes...</div>
      ) : notes.length === 0 ? (
        <EmptyState icon={Lightbulb} message="Notes you add appear here" />
      ) : (
        <NoteGrid
          notes={notes}
          checklistItemsByNoteId={checklistItemsByNoteId ?? {}}
        />
      )}

      <NoteModal />
    </>
  );
}
