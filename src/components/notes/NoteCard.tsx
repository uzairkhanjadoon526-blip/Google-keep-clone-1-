'use client';

import React from 'react';
import { CheckSquare, Square, Trash2 } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { LinkifiedText } from '@/components/notes/LinkifiedText';
import { trashNoteWithUndo } from '@/features/notes/noteActions';
import { updateChecklistItem } from '@/lib/db/repositories/checklistRepository';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils/cn';
import type { ChecklistItem, Note } from '@/types/domain';

const MAX_CARD_CHECKLIST_ITEMS = 8;

interface NoteCardProps {
  note: Note;
  checklistItems?: ChecklistItem[];
}

/**
 * Google Keep note card supporting both text previews and interactive checklist toggling.
 */
export function NoteCard({ note, checklistItems = [] }: NoteCardProps) {
  const openNoteModal = useUIStore((s) => s.openNoteModal);

  const hasTitle = note.title.trim().length > 0;
  const hasContent = note.content.trim().length > 0;

  const uncheckedItems = checklistItems.filter((item) => !item.is_checked);
  const checkedItems = checklistItems.filter((item) => item.is_checked);
  const visibleUnchecked = uncheckedItems.slice(0, MAX_CARD_CHECKLIST_ITEMS);
  const hiddenUncheckedCount = Math.max(
    0,
    uncheckedItems.length - MAX_CARD_CHECKLIST_ITEMS
  );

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

  const handleToggleChecklistItem = async (
    e: React.MouseEvent<HTMLButtonElement>,
    item: ChecklistItem
  ) => {
    e.stopPropagation();
    await updateChecklistItem(item.id, { is_checked: !item.is_checked });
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

      {note.type === 'checklist' ? (
        <div className="flex flex-col gap-1">
          {visibleUnchecked.map((item) => (
            <div
              key={item.id}
              className={cn(
                'flex items-start gap-2 text-sm leading-snug text-keep-text',
                item.indent_level === 1 && 'pl-5'
              )}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={`Check ${item.text || 'item'}`}
                onClick={(e) => void handleToggleChecklistItem(e, item)}
                className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded text-keep-text-secondary hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
              >
                <Square className="h-4 w-4" />
              </button>
              <span className="min-w-0 flex-1 break-words">
                {item.text || <span className="italic text-keep-text-muted">Empty item</span>}
              </span>
            </div>
          ))}

          {hiddenUncheckedCount > 0 ? (
            <p className="pl-6 text-xs text-keep-text-secondary">
              ... +{hiddenUncheckedCount} more item{hiddenUncheckedCount === 1 ? '' : 's'}
            </p>
          ) : null}

          {checkedItems.length > 0 ? (
            <div className="mt-1 flex items-center gap-2 border-t border-keep-border/60 pt-1.5 text-xs text-keep-text-secondary">
              <CheckSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                +{checkedItems.length} checked item{checkedItems.length === 1 ? '' : 's'}
              </span>
            </div>
          ) : null}

          {uncheckedItems.length === 0 && checkedItems.length === 0 && !hasTitle ? (
            <p className="text-sm italic text-keep-text-muted">Empty list</p>
          ) : null}
        </div>
      ) : hasContent ? (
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
        <IconButton label="Delete note" size="sm" onClick={handleDelete}>
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>
    </article>
  );
}
