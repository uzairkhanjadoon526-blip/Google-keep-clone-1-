'use client';

import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteGrid } from '@/components/notes/NoteGrid';
import { NoteModal } from '@/components/notes/NoteModal';
import { useChecklistMap } from '@/features/notes/useChecklistMap';
import { useNoteLabelsMap } from '@/features/notes/useNoteLabelsMap';
import { useAttachmentMap } from '@/features/notes/useAttachmentMap';
import { useVoiceRecordingMap } from '@/features/notes/useVoiceRecordingMap';
import { listArchivedNotes } from '@/lib/db/repositories/noteRepository';

/**
 * Archive workspace listing archived notes with unarchive, pin, labels, copy, and delete actions.
 */
export function ArchiveWorkspace() {
  const notes = useLiveQuery(async () => {
    if (typeof window === 'undefined') return undefined;
    return listArchivedNotes();
  }, []);

  const checklistItemsByNoteId = useChecklistMap(notes);
  const labelsByNoteId = useNoteLabelsMap(notes);
  const attachmentsByNoteId = useAttachmentMap(notes);
  const voiceRecordingsByNoteId = useVoiceRecordingMap(notes);

  if (notes === undefined) {
    return <div className="py-16 text-center text-sm text-keep-text-muted">Loading archive...</div>;
  }

  return (
    <>
      {notes.length === 0 ? (
        <EmptyState icon={Archive} message="Your archived notes appear here" />
      ) : (
        <NoteGrid
          notes={notes}
          checklistItemsByNoteId={checklistItemsByNoteId}
          labelsByNoteId={labelsByNoteId}
          attachmentsByNoteId={attachmentsByNoteId}
          voiceRecordingsByNoteId={voiceRecordingsByNoteId}
        />
      )}
      <NoteModal />
    </>
  );
}
