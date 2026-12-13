'use client';

import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteGrid } from '@/components/notes/NoteGrid';
import { NoteModal } from '@/components/notes/NoteModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useChecklistMap } from '@/features/notes/useChecklistMap';
import { useNoteLabelsMap } from '@/features/notes/useNoteLabelsMap';
import { useAttachmentMap } from '@/features/notes/useAttachmentMap';
import { useVoiceRecordingMap } from '@/features/notes/useVoiceRecordingMap';
import {
  emptyTrash,
  listTrashedNotes,
  purgeExpiredTrash,
} from '@/lib/db/repositories/noteRepository';
import { useUIStore } from '@/stores/uiStore';

/**
 * Trash workspace enforcing 7-day auto-purge, Empty Trash confirmation, restore, and permanent deletion.
 */
export function TrashWorkspace() {
  const [isConfirmEmptyOpen, setIsConfirmEmptyOpen] = useState(false);

  useEffect(() => {
    void purgeExpiredTrash(7);
  }, []);

  const notes = useLiveQuery(async () => {
    if (typeof window === 'undefined') return undefined;
    return listTrashedNotes();
  }, []);

  const checklistItemsByNoteId = useChecklistMap(notes);
  const labelsByNoteId = useNoteLabelsMap(notes);
  const attachmentsByNoteId = useAttachmentMap(notes);
  const voiceRecordingsByNoteId = useVoiceRecordingMap(notes);

  const handleEmptyTrash = async () => {
    setIsConfirmEmptyOpen(false);
    const count = await emptyTrash();
    if (count > 0) {
      useUIStore.getState().showToast({
        message: 'Trash emptied',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
        <p className="italic text-keep-text-secondary">
          Notes in Trash are deleted after 7 days.
        </p>
        {notes && notes.length > 0 ? (
          <button
            type="button"
            onClick={() => setIsConfirmEmptyOpen(true)}
            className="rounded px-3 py-1.5 text-sm font-medium text-blue-600 transition-colors hover:bg-blue-500/10 dark:text-blue-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
          >
            Empty Trash
          </button>
        ) : null}
      </div>

      {notes === undefined ? (
        <div className="py-16 text-center text-sm text-keep-text-muted">Loading trash...</div>
      ) : notes.length === 0 ? (
        <EmptyState icon={Trash2} message="No notes in Trash" />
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

      <ConfirmDialog
        isOpen={isConfirmEmptyOpen}
        title="Empty trash?"
        description="All notes in Trash will be permanently deleted and cannot be recovered."
        confirmLabel="Empty Trash"
        destructive
        onCancel={() => setIsConfirmEmptyOpen(false)}
        onConfirm={handleEmptyTrash}
      />
    </div>
  );
}
