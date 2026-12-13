'use client';

import React, { useMemo } from 'react';
import { NoteGrid } from '@/components/notes/NoteGrid';
import type { Attachment, ChecklistItem, Label, Note, VoiceRecording } from '@/types/domain';

interface SectionedNoteGridProps {
  notes: Note[];
  checklistItemsByNoteId?: Record<string, ChecklistItem[]>;
  labelsByNoteId?: Record<string, Label[]>;
  attachmentsByNoteId?: Record<string, Attachment[]>;
  voiceRecordingsByNoteId?: Record<string, VoiceRecording[]>;
  showArchiveSection?: boolean;
  isSortable?: boolean;
}

/**
 * Renders notes grouped into Pinned, Others, and optional Archive sections matching Google Keep.
 * Drag-and-drop reordering is enabled only on the "Others" section when `isSortable` is true.
 */
export function SectionedNoteGrid({
  notes,
  checklistItemsByNoteId = {},
  labelsByNoteId = {},
  attachmentsByNoteId = {},
  voiceRecordingsByNoteId = {},
  showArchiveSection = false,
  isSortable = false,
}: SectionedNoteGridProps) {
  const { pinnedNotes, otherNotes, archivedNotes } = useMemo(() => {
    const active = showArchiveSection ? notes.filter((n) => !n.is_archived) : notes;
    const archived = showArchiveSection ? notes.filter((n) => n.is_archived) : [];
    return {
      pinnedNotes: active.filter((n) => n.is_pinned),
      otherNotes: active.filter((n) => !n.is_pinned),
      archivedNotes: archived,
    };
  }, [notes, showArchiveSection]);

  const showOthersHeading = pinnedNotes.length > 0 || archivedNotes.length > 0;

  return (
    <div className="space-y-8">
      {pinnedNotes.length > 0 ? (
        <section aria-label="Pinned notes">
          <h2 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Pinned
          </h2>
          <NoteGrid
            notes={pinnedNotes}
            checklistItemsByNoteId={checklistItemsByNoteId}
            labelsByNoteId={labelsByNoteId}
            attachmentsByNoteId={attachmentsByNoteId}
            voiceRecordingsByNoteId={voiceRecordingsByNoteId}
          />
        </section>
      ) : null}

      {otherNotes.length > 0 ? (
        <section aria-label="Other notes">
          {showOthersHeading ? (
            <h2 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
              Others
            </h2>
          ) : null}
          <NoteGrid
            notes={otherNotes}
            checklistItemsByNoteId={checklistItemsByNoteId}
            labelsByNoteId={labelsByNoteId}
            attachmentsByNoteId={attachmentsByNoteId}
            voiceRecordingsByNoteId={voiceRecordingsByNoteId}
            isSortable={isSortable}
          />
        </section>
      ) : null}

      {archivedNotes.length > 0 ? (
        <section aria-label="Archived notes">
          <h2 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Archive
          </h2>
          <NoteGrid
            notes={archivedNotes}
            checklistItemsByNoteId={checklistItemsByNoteId}
            labelsByNoteId={labelsByNoteId}
            attachmentsByNoteId={attachmentsByNoteId}
            voiceRecordingsByNoteId={voiceRecordingsByNoteId}
          />
        </section>
      ) : null}
    </div>
  );
}
