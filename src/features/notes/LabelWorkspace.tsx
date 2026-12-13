'use client';

import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Tag } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteComposer } from '@/components/notes/NoteComposer';
import { NoteModal } from '@/components/notes/NoteModal';
import { SectionedNoteGrid } from '@/components/notes/SectionedNoteGrid';
import { useChecklistMap } from '@/features/notes/useChecklistMap';
import { useNoteLabelsMap } from '@/features/notes/useNoteLabelsMap';
import { useAttachmentMap } from '@/features/notes/useAttachmentMap';
import { useVoiceRecordingMap } from '@/features/notes/useVoiceRecordingMap';
import { getLabelById, listNotesForLabel } from '@/lib/db/repositories/labelRepository';

interface LabelWorkspaceProps {
  labelId: string;
}

/**
 * Filtered workspace for a single label, pre-attaching the label to newly composed notes.
 */
export function LabelWorkspace({ labelId }: LabelWorkspaceProps) {
  const data = useLiveQuery(async () => {
    if (typeof window === 'undefined') return undefined;
    const [label, notes] = await Promise.all([
      getLabelById(labelId),
      listNotesForLabel(labelId),
    ]);
    return { label: label ?? null, notes };
  }, [labelId]);

  const checklistItemsByNoteId = useChecklistMap(data?.notes);
  const labelsByNoteId = useNoteLabelsMap(data?.notes);
  const attachmentsByNoteId = useAttachmentMap(data?.notes);
  const voiceRecordingsByNoteId = useVoiceRecordingMap(data?.notes);

  if (data === undefined) {
    return <div className="py-16 text-center text-sm text-keep-text-muted">Loading label...</div>;
  }

  if (!data.label) {
    return (
      <EmptyState
        icon={Tag}
        message="Label not found"
        submessage="This label may have been deleted."
      />
    );
  }

  return (
    <>
      <NoteComposer defaultLabelIds={[data.label.id]} />

      {data.notes.length === 0 ? (
        <EmptyState
          icon={Tag}
          message={`No notes with label "${data.label.name}" yet`}
        />
      ) : (
        <SectionedNoteGrid
          notes={data.notes}
          checklistItemsByNoteId={checklistItemsByNoteId}
          labelsByNoteId={labelsByNoteId}
          attachmentsByNoteId={attachmentsByNoteId}
          voiceRecordingsByNoteId={voiceRecordingsByNoteId}
          showArchiveSection
        />
      )}

      <NoteModal />
    </>
  );
}
