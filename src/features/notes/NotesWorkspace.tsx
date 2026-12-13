'use client';

import React, { useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteComposer } from '@/components/notes/NoteComposer';
import { NoteGrid } from '@/components/notes/NoteGrid';
import { NoteModal } from '@/components/notes/NoteModal';
import { listActiveNotes } from '@/lib/db/repositories/noteRepository';

/**
 * Primary Keep Notes workspace subscribing reactively to IndexedDB active notes.
 */
export function NotesWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const composeParam = searchParams.get('compose');
  const shouldForceExpand = composeParam === 'note';

  const notes = useLiveQuery(async () => {
    if (typeof window === 'undefined') return undefined;
    return listActiveNotes();
  }, []);

  const handleExpandHandled = useCallback(() => {
    router.replace('/', { scroll: false });
  }, [router]);

  return (
    <>
      <NoteComposer
        forceExpand={shouldForceExpand}
        onExpandHandled={handleExpandHandled}
      />

      {notes === undefined ? (
        <div className="py-16 text-center text-sm text-keep-text-muted">Loading notes...</div>
      ) : notes.length === 0 ? (
        <EmptyState icon={Lightbulb} message="Notes you add appear here" />
      ) : (
        <NoteGrid notes={notes} />
      )}

      <NoteModal />
    </>
  );
}
