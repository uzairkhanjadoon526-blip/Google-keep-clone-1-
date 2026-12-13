'use client';

import React, { useCallback } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { NoteCard } from '@/components/notes/NoteCard';
import { useUIStore } from '@/stores/uiStore';
import { reorderNotes } from '@/lib/db/repositories/noteRepository';
import type { Attachment, ChecklistItem, Label, Note, VoiceRecording } from '@/types/domain';

interface NoteGridProps {
  notes: Note[];
  checklistItemsByNoteId?: Record<string, ChecklistItem[]>;
  labelsByNoteId?: Record<string, Label[]>;
  attachmentsByNoteId?: Record<string, Attachment[]>;
  voiceRecordingsByNoteId?: Record<string, VoiceRecording[]>;
  isSortable?: boolean;
}

/**
 * Renders notes in either a responsive CSS masonry grid or a centered single-column list.
 * When `isSortable` is true, notes can be dragged to reorder (grid and list views).
 */
export function NoteGrid({
  notes,
  checklistItemsByNoteId = {},
  labelsByNoteId = {},
  attachmentsByNoteId = {},
  voiceRecordingsByNoteId = {},
  isSortable = false,
}: NoteGridProps) {
  const viewMode = useUIStore((s) => s.viewMode);
  const selectedNoteIds = useUIStore((s) => s.selectedNoteIds);
  const isSelectionMode = selectedNoteIds.length > 0;
  const canSort = isSortable && !isSelectionMode;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const oldIndex = notes.findIndex((n) => n.id === active.id);
      const newIndex = notes.findIndex((n) => n.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return;

      const reordered = arrayMove(notes, oldIndex, newIndex);
      const orderedIds = reordered.map((n) => n.id);
      await reorderNotes(orderedIds);
    },
    [notes]
  );

  const renderCard = (note: Note, index: number) => (
    <NoteCard
      key={note.id}
      note={note}
      index={index}
      checklistItems={checklistItemsByNoteId[note.id]}
      labels={labelsByNoteId[note.id]}
      attachments={attachmentsByNoteId?.[note.id]}
      voiceRecordings={voiceRecordingsByNoteId?.[note.id]}
      sortable={canSort}
    />
  );

  if (viewMode === 'list') {
    if (canSort) {
      return (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={notes.map((n) => n.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3">
              {notes.map((note, index) => (
                <div key={note.id}>{renderCard(note, index)}</div>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      );
    }
    return (
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3">
        {notes.map((note, index) => renderCard(note, index))}
      </div>
    );
  }

  if (canSort) {
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={notes.map((n) => n.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
            {notes.map((note, index) => (
              <div key={note.id} className="mb-4 break-inside-avoid">
                {renderCard(note, index)}
              </div>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    );
  }

  return (
    <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
      {notes.map((note, index) => (
        <div key={note.id} className="mb-4 break-inside-avoid">
          {renderCard(note, index)}
        </div>
      ))}
    </div>
  );
}
