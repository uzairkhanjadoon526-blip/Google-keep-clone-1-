'use client';

import React, { useCallback, useRef, useState } from 'react';
import { CSS } from '@dnd-kit/utilities';
import { useSortable } from '@dnd-kit/sortable';
import {
  Archive,
  ArchiveRestore,
  Check,
  CheckSquare,
  Clock,
  Copy,
  GripVertical,
  Mic,
  Palette,
  Pin,
  PinOff,
  RotateCcw,
  Square,
  Tag,
  Trash2,
} from 'lucide-react';
import { LabelChipList } from '@/components/labels/LabelChipList';
import { LabelPickerPopover } from '@/components/labels/LabelPickerPopover';
import { AppearancePicker } from '@/components/notes/AppearancePicker';
import { LinkifiedText } from '@/components/notes/LinkifiedText';
import { NoteBackgroundLayer } from '@/components/notes/NoteBackgroundLayer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconButton } from '@/components/ui/IconButton';
import {
  archiveNoteWithUndo,
  deleteForeverWithToast,
  duplicateNoteWithToast,
  restoreTrashedNotesWithToast,
  togglePinWithFeedback,
  trashNoteWithUndo,
} from '@/features/notes/noteActions';
import { getNoteColorCssVar } from '@/lib/constants/colors';
import { updateChecklistItem } from '@/lib/db/repositories/checklistRepository';
import { formatReminderTime } from '@/lib/utils/dates';
import {
  attachLabelToNotes,
  detachLabelFromNotes,
} from '@/lib/db/repositories/labelRepository';
import { updateNoteAppearance } from '@/lib/db/repositories/noteRepository';
import { getBlob } from '@/lib/db/repositories/attachmentRepository';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils/cn';
import type { Attachment, ChecklistItem, Label, Note, VoiceRecording } from '@/types/domain';

const MAX_CARD_CHECKLIST_ITEMS = 8;
const LONG_PRESS_MS = 480;

interface NoteCardProps {
  note: Note;
  checklistItems?: ChecklistItem[];
  labels?: Label[];
  attachments?: Attachment[];
  voiceRecordings?: VoiceRecording[];
  sortable?: boolean;
  index?: number;
}

/**
 * Google Keep note card with selection checkmark, pin, labels, archive/trash actions, and checklists.
 */
export function NoteCard({
  note,
  checklistItems = [],
  labels = [],
  attachments = [],
  voiceRecordings = [],
  sortable = false,
}: NoteCardProps) {
  const openNoteModal = useUIStore((s) => s.openNoteModal);
  const selectedNoteIds = useUIStore((s) => s.selectedNoteIds);
  const toggleNoteSelection = useUIStore((s) => s.toggleNoteSelection);

  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [paletteAnchor, setPaletteAnchor] = useState<HTMLButtonElement | null>(null);
  const [isLabelPickerOpen, setIsLabelPickerOpen] = useState(false);
  const [labelAnchor, setLabelAnchor] = useState<HTMLButtonElement | null>(null);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

  const longPressTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: note.id,
    disabled: !sortable || sortable && selectedNoteIds.length > 0,
  });

  const cardStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isSelected = selectedNoteIds.includes(note.id);
  const isSelectionMode = selectedNoteIds.length > 0;

  const hasTitle = note.title.trim().length > 0;
  const hasContent = note.content.trim().length > 0;

  const uncheckedItems = checklistItems.filter((item) => !item.is_checked);
  const checkedItems = checklistItems.filter((item) => item.is_checked);
  const visibleUnchecked = uncheckedItems.slice(0, MAX_CARD_CHECKLIST_ITEMS);
  const hiddenUncheckedCount = Math.max(
    0,
    uncheckedItems.length - MAX_CARD_CHECKLIST_ITEMS
  );

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (sortable) return; // let dnd-kit handle dragging
      if (e.pointerType !== 'touch') return;
      suppressClickRef.current = false;
      clearLongPress();
      longPressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = true;
        toggleNoteSelection(note.id);
      }, LONG_PRESS_MS);
    },
    [sortable, toggleNoteSelection, note.id]
  );

  const handleCardClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (isSelectionMode) {
      toggleNoteSelection(note.id);
    } else {
      openNoteModal(note.id);
    }
  };

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (isSelectionMode) {
        toggleNoteSelection(note.id);
      } else {
        openNoteModal(note.id);
      }
    }
  };

  const handleToggleChecklistItem = async (
    e: React.MouseEvent<HTMLButtonElement>,
    item: ChecklistItem
  ) => {
    e.stopPropagation();
    if (note.is_trashed) return;
    await updateChecklistItem(item.id, { is_checked: !item.is_checked });
  };

  const isPopoverOpen = isAppearanceOpen || isLabelPickerOpen;

  return (
    <>
      <article
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        aria-label={hasTitle ? `Open note ${note.title}` : 'Open note'}
        onClick={handleCardClick}
        onKeyDown={handleCardKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={clearLongPress}
        onPointerCancel={clearLongPress}
        onPointerMove={clearLongPress}
        style={{
          backgroundColor: getNoteColorCssVar(note.color),
          ...cardStyle,
        }}
        className={cn(
          'group relative flex w-full cursor-pointer flex-col rounded-lg border px-4 pb-2 pt-3 text-left transition-colors',
          isSelected
            ? 'border-2 border-keep-text'
            : note.color === 'default'
              ? 'border-keep-border'
              : 'border-transparent dark:border-white/10',
          isDragging && 'opacity-75 border-keep-text',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent'
        )}
      >
        {/* Top-left Selection Checkmark */}
        <button
          type="button"
          aria-label={isSelected ? 'Deselect note' : 'Select note'}
          title={isSelected ? 'Deselect note' : 'Select note'}
          onClick={(e) => {
            e.stopPropagation();
            toggleNoteSelection(note.id);
          }}
          className={cn(
            'absolute -left-2 -top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border transition-opacity',
            'focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
            isSelected
              ? 'border-keep-text bg-keep-text text-keep-bg opacity-100'
              : cn(
                  'border-keep-border bg-keep-elevated text-keep-text-secondary hover:text-keep-text',
                  isSelectionMode
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                )
          )}
        >
          <Check className="h-3.5 w-3.5 stroke-[2.75]" />
        </button>

        {/* Top-right Pin Button (hidden in Trash) */}
        {!note.is_trashed && !isSelectionMode ? (
          <div
            className={cn(
              'absolute right-1.5 top-1.5 z-20 transition-opacity',
              note.is_pinned
                ? 'opacity-100'
                : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
            )}
          >
            <IconButton
              label={note.is_pinned ? 'Unpin note' : 'Pin note'}
              size="sm"
              active={note.is_pinned}
              onClick={(e) => {
                e.stopPropagation();
                void togglePinWithFeedback(note);
              }}
            >
              {note.is_pinned ? (
                <PinOff className="h-4 w-4" />
              ) : (
                <Pin className="h-4 w-4" />
              )}
            </IconButton>
          </div>
        ) : null}

        <NoteBackgroundLayer background={note.background} />

        {/* Drag handle (visible when sortable) */}
        {sortable && !note.is_trashed ? (
          <div
            className="absolute left-1.5 top-1.5 z-20 opacity-0 group-hover:opacity-100 transition-opacity"
            aria-label="Drag to reorder"
          >
            <GripVertical className="h-4 w-4 text-keep-text-secondary" />
          </div>
        ) : null}

        <div className="relative z-10 flex flex-col">
          {hasTitle ? (
            <div className="mb-1.5 flex items-center gap-1.5 break-words pr-7">
              <h3 className="text-base font-medium leading-snug text-keep-text">
                {note.title}
              </h3>
              {note.reminder_at && !note.is_trashed ? (
                <span
                  className="flex items-center gap-1 rounded-full border border-blue-200/60 bg-blue-50/60 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:border-blue-900/30 dark:bg-blue-900/20 dark:text-blue-300"
                  aria-label={`Reminder ${formatReminderTime(note.reminder_at)}`}
                >
                  <Clock className="h-3 w-3 shrink-0" />
                  <span>{formatReminderTime(note.reminder_at)}</span>
                </span>
              ) : null}
            </div>
          ) : null}

          {note.type === 'checklist' ? (
            <div className={cn('flex flex-col gap-1', !hasTitle && 'pr-7')}>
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
                    disabled={note.is_trashed}
                    onClick={(e) => void handleToggleChecklistItem(e, item)}
                    className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded text-keep-text-secondary hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent disabled:pointer-events-none"
                  >
                    <Square className="h-4 w-4" />
                  </button>
                  <span className="min-w-0 flex-1 break-words">
                    {item.text || (
                      <span className="italic text-keep-text-muted">Empty item</span>
                    )}
                  </span>
                </div>
              ))}

              {hiddenUncheckedCount > 0 ? (
                <p className="pl-6 text-xs text-keep-text-secondary">
                  ... +{hiddenUncheckedCount} more item{hiddenUncheckedCount === 1 ? '' : 's'}
                </p>
              ) : null}

              {checkedItems.length > 0 ? (
                <div className="mt-1 flex items-center gap-2 border-t border-keep-border/50 pt-1.5 text-xs text-keep-text-secondary">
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
                !hasTitle && 'pr-7 text-[15px]'
              )}
            >
              <LinkifiedText text={note.content} />
            </div>
          ) : !hasTitle ? (
            <p className="text-sm italic text-keep-text-muted">Empty note</p>
          ) : null}

          <LabelChipList
            labels={labels}
            maxVisible={3}
            readOnly={note.is_trashed}
            onRemove={(labelId) => void detachLabelFromNotes([note.id], labelId)}
            className="mt-2.5"
          />

          {attachments.length > 0 && !note.is_trashed ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {attachments.map((attachment) => (
                <div key={attachment.id} className="relative">
                  <img
                    src=""
                    alt={attachment.file_name}
                    className="h-12 w-12 rounded object-cover"
                    loading="lazy"
                    style={{ backgroundColor: '#e5e7eb' }}
                    onError={(e) => {
                      void getBlob(attachment.local_blob_id).then((blob) => {
                        if (blob) {
                          (e.target as HTMLImageElement).src = URL.createObjectURL(blob);
                        }
                      });
                    }}
                  />
                  <span
                    className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 py-0.5 rounded-b-md truncate"
                    title={attachment.file_name}
                  >
                    {attachment.file_name}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {voiceRecordings.length > 0 && !note.is_trashed ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {voiceRecordings.map((recording) => (
                <div
                  key={recording.id}
                  className="flex items-center gap-1 rounded-full border border-keep-border bg-keep-elevated px-2.5 py-0.5"
                >
                  <Mic className="h-3 w-3 shrink-0 text-keep-text-secondary" />
                  <span className="text-[10px] text-keep-text-secondary truncate max-w-[120px]">
                    {recording.file_name}
                  </span>
                  <span className="text-[10px] text-keep-text-muted ml-1">
                    {Math.round(recording.duration_seconds)}s
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {/* Card Footer Actions */}
          <div
            className={cn(
              'mt-2 flex items-center justify-end gap-0.5 transition-opacity',
              isSelectionMode
                ? 'pointer-events-none opacity-0'
                : isPopoverOpen
                  ? 'opacity-100'
                  : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
            )}
          >
            {note.is_trashed ? (
              <>
                <IconButton
                  label="Delete forever"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsConfirmDeleteOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label="Restore"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    void restoreTrashedNotesWithToast([note.id]);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </IconButton>
              </>
            ) : (
              <>
                <IconButton
                  label="Background options"
                  size="sm"
                  active={isAppearanceOpen}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsLabelPickerOpen(false);
                    setPaletteAnchor(e.currentTarget);
                    setIsAppearanceOpen((prev) => !prev);
                  }}
                >
                  <Palette className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label="Change labels"
                  size="sm"
                  active={isLabelPickerOpen}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsAppearanceOpen(false);
                    setLabelAnchor(e.currentTarget);
                    setIsLabelPickerOpen((prev) => !prev);
                  }}
                >
                  <Tag className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label={note.is_archived ? 'Unarchive' : 'Archive'}
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    void archiveNoteWithUndo(note.id, !note.is_archived);
                  }}
                >
                  {note.is_archived ? (
                    <ArchiveRestore className="h-4 w-4" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                </IconButton>

                <IconButton
                  label="Make a copy"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    void duplicateNoteWithToast(note.id);
                  }}
                >
                  <Copy className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label="Delete note"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    void trashNoteWithUndo(note.id);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </>
            )}
          </div>
        </div>

        <AppearancePicker
          isOpen={isAppearanceOpen}
          anchorEl={paletteAnchor}
          selectedColor={note.color}
          selectedBackground={note.background}
          onSelectColor={(color) => void updateNoteAppearance(note.id, { color })}
          onSelectBackground={(background) =>
            void updateNoteAppearance(note.id, { background })
          }
          onClose={() => setIsAppearanceOpen(false)}
        />

        <LabelPickerPopover
          isOpen={isLabelPickerOpen}
          anchorEl={labelAnchor}
          selectedLabelIds={labels.map((l) => l.id)}
          onToggleLabel={async (labelId, nextChecked) => {
            if (nextChecked) {
              await attachLabelToNotes([note.id], labelId);
            } else {
              await detachLabelFromNotes([note.id], labelId);
            }
          }}
          onClose={() => setIsLabelPickerOpen(false)}
        />
      </article>

      <ConfirmDialog
        isOpen={isConfirmDeleteOpen}
        title="Delete note forever?"
        description="This note will be permanently deleted and cannot be recovered."
        confirmLabel="Delete forever"
        destructive
        onCancel={() => setIsConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setIsConfirmDeleteOpen(false);
          await deleteForeverWithToast([note.id]);
        }}
      />
    </>
  );
}
