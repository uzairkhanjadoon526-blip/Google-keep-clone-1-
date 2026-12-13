'use client';

import React, { useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteComposer } from '@/components/notes/NoteComposer';
import { NoteGrid } from '@/components/notes/NoteGrid';
import { NoteModal } from '@/components/notes/NoteModal';
import { useChecklistMap } from '@/features/notes/useChecklistMap';
import { listActiveNotes } from '@/lib/db/repositories/noteRepository';

/**
 * Primary Keep Notes workspace splitting active notes into Pinned and Others sections.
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

  const checklistItemsByNoteId = useChecklistMap(notes);

  const { pinnedNotes, otherNotes } = useMemo(() => {
    const all = notes ?? [];
    return {
      pinnedNotes: all.filter((n) => n.is_pinned),
      otherNotes: all.filter((n) => !n.is_pinned),
    };
  }, [notes]);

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
        <div className="space-y-8">
          {pinnedNotes.length > 0 ? (
            <section aria-label="Pinned notes">
              <h2 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
                Pinned
              </h2>
              <NoteGrid
                notes={pinnedNotes}
                checklistItemsByNoteId={checklistItemsByNoteId}
              />
            </section>
          ) : null}

          {otherNotes.length > 0 ? (
            <section aria-label="Other notes">
              {pinnedNotes.length > 0 ? (
                <h2 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
                  Others
                </h2>
              ) : null}
              <NoteGrid
                notes={otherNotes}
                checklistItemsByNoteId={checklistItemsByNoteId}
              />
            </section>
          ) : null}
        </div>
      )}

      <NoteModal />
    </>
  );
}
