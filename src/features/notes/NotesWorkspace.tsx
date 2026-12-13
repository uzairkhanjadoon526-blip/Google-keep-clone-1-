'use client';

import React, { useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteComposer } from '@/components/notes/NoteComposer';
import { NoteModal } from '@/components/notes/NoteModal';
import { SectionedNoteGrid } from '@/components/notes/SectionedNoteGrid';
import { useChecklistMap } from '@/features/notes/useChecklistMap';
import { useNoteLabelsMap } from '@/features/notes/useNoteLabelsMap';
import { useAttachmentMap } from '@/features/notes/useAttachmentMap';
import { useVoiceRecordingMap } from '@/features/notes/useVoiceRecordingMap';
import { listActiveNotes } from '@/lib/db/repositories/noteRepository';

/**
 * Primary Keep Notes workspace subscribing reactively to active notes, checklists, and labels.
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
  const labelsByNoteId = useNoteLabelsMap(notes);
  const attachmentsByNoteId = useAttachmentMap(notes);
  const voiceRecordingsByNoteId = useVoiceRecordingMap(notes);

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
        <SectionedNoteGrid
          notes={notes}
          checklistItemsByNoteId={checklistItemsByNoteId}
          labelsByNoteId={labelsByNoteId}
          attachmentsByNoteId={attachmentsByNoteId}
          voiceRecordingsByNoteId={voiceRecordingsByNoteId}
          isSortable
        />
      )}

      <NoteModal />
    </>
  );
}
