'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { LinkifiedText } from '@/components/notes/LinkifiedText';
import { trashNoteWithUndo } from '@/features/notes/noteActions';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils/cn';
import type { Note } from '@/types/domain';

interface NoteCardProps {
  note: Note;
}

/**
 * Google Keep note card displaying title, linkified body preview, and hover/focus delete action.
 */
export function NoteCard({ note }: NoteCardProps) {
  const openNoteModal = useUIStore((s) => s.openNoteModal);

  const hasTitle = note.title.trim().length > 0;
  const hasContent = note.content.trim().length > 0;

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openNoteModal(note.id);
    }
  };

  const handleDelete = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await trashNoteWithUndo(note.id);
  };

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={hasTitle ? `Open note ${note.title}` : 'Open note'}
      onClick={() => openNoteModal(note.id)}
      onKeyDown={handleCardKeyDown}
      className={cn(
        'group relative flex w-full cursor-pointer flex-col rounded-lg border border-keep-border bg-[var(--note-default)] px-4 pb-2 pt-3 text-left transition-shadow',
        'hover:shadow-keep-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent'
      )}
    >
      {hasTitle ? (
        <h3 className="mb-1.5 break-words text-base font-medium leading-snug text-keep-text">
          {note.title}
        </h3>
      ) : null}

      {hasContent ? (
        <div
          className={cn(
            'line-clamp-[12] text-sm leading-relaxed text-keep-text',
            !hasTitle && 'text-[15px]'
          )}
        >
          <LinkifiedText text={note.content} />
        </div>
      ) : !hasTitle ? (
        <p className="text-sm italic text-keep-text-muted">Empty note</p>
      ) : null}

      <div className="mt-2 flex items-center justify-end opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <IconButton
          label="Delete note"
          size="sm"
          onClick={handleDelete}
        >
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>
    </article>
  );
}
