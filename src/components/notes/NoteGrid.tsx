'use client';

import React from 'react';
import { NoteCard } from '@/components/notes/NoteCard';
import { useUIStore } from '@/stores/uiStore';
import type { ChecklistItem, Label, Note } from '@/types/domain';

interface NoteGridProps {
  notes: Note[];
  checklistItemsByNoteId?: Record<string, ChecklistItem[]>;
  labelsByNoteId?: Record<string, Label[]>;
}

/**
 * Renders notes in either a responsive CSS masonry grid or a centered single-column list.
 */
export function NoteGrid({
  notes,
  checklistItemsByNoteId = {},
  labelsByNoteId = {},
}: NoteGridProps) {
  const viewMode = useUIStore((s) => s.viewMode);

  if (viewMode === 'list') {
    return (
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3">
        {notes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            checklistItems={checklistItemsByNoteId[note.id]}
            labels={labelsByNoteId[note.id]}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
      {notes.map((note) => (
        <div key={note.id} className="mb-4 break-inside-avoid">
          <NoteCard
            note={note}
            checklistItems={checklistItemsByNoteId[note.id]}
            labels={labelsByNoteId[note.id]}
          />
        </div>
      ))}
    </div>
  );
}
