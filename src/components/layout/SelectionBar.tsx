'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  ArchiveRestore,
  Palette,
  Pin,
  PinOff,
  RotateCcw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { LabelPickerPopover } from '@/components/labels/LabelPickerPopover';
import { AppearancePicker } from '@/components/notes/AppearancePicker';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconButton } from '@/components/ui/IconButton';
import {
  bulkAppearanceNotes,
  bulkArchiveNotesWithUndo,
  bulkPinNotes,
  bulkTrashNotesWithUndo,
  deleteForeverWithToast,
  restoreTrashedNotesWithToast,
} from '@/features/notes/noteActions';
import type { NoteColorKey } from '@/lib/constants/colors';
import { db } from '@/lib/db/dexie';
import {
  attachLabelToNotes,
  detachLabelFromNotes,
  listLabelsByNoteIds,
} from '@/lib/db/repositories/labelRepository';
import { useUIStore } from '@/stores/uiStore';

/**
 * Contextual top selection toolbar rendered when one or more notes are selected.
 */
export function SelectionBar() {
  const pathname = usePathname();
  const selectedNoteIds = useUIStore((s) => s.selectedNoteIds);
  const clearSelection = useUIStore((s) => s.clearSelection);

  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [paletteAnchor, setPaletteAnchor] = useState<HTMLButtonElement | null>(null);
  const [isLabelPickerOpen, setIsLabelPickerOpen] = useState(false);
  const [labelAnchor, setLabelAnchor] = useState<HTMLButtonElement | null>(null);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

  const selectedIdsKey = selectedNoteIds.join(',');

  const selectedNotes = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !selectedIdsKey) return [];
    const rows = await db.notes.bulkGet(selectedIdsKey.split(','));
    return rows.filter((n): n is NonNullable<typeof n> => Boolean(n && !n.deleted_at));
  }, [selectedIdsKey]);

  const labelsByNoteId = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !selectedIdsKey) return {};
    return listLabelsByNoteIds(selectedIdsKey.split(','));
  }, [selectedIdsKey]);

  useEffect(() => {
    clearSelection();
    setIsAppearanceOpen(false);
    setIsLabelPickerOpen(false);
    setIsConfirmDeleteOpen(false);
  }, [pathname, clearSelection]);

  useEffect(() => {
    if (selectedNoteIds.length === 0) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !isAppearanceOpen &&
        !isLabelPickerOpen &&
        !isConfirmDeleteOpen
      ) {
        clearSelection();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedNoteIds.length,
    isAppearanceOpen,
    isLabelPickerOpen,
    isConfirmDeleteOpen,
    clearSelection,
  ]);

  const commonLabelIds = useMemo(() => {
    if (selectedNoteIds.length === 0 || !labelsByNoteId) return [];
    const firstLabels = labelsByNoteId[selectedNoteIds[0]] ?? [];
    return firstLabels
      .filter((label) =>
        selectedNoteIds.every((id) =>
          (labelsByNoteId[id] ?? []).some((l) => l.id === label.id)
        )
      )
      .map((l) => l.id);
  }, [selectedNoteIds, labelsByNoteId]);

  if (selectedNoteIds.length === 0) return null;

  const notes = selectedNotes ?? [];
  const isTrashContext =
    pathname === '/trash' || (notes.length > 0 && notes.every((n) => n.is_trashed));
  const isArchiveContext =
    pathname === '/archive' || (notes.length > 0 && notes.every((n) => n.is_archived));
  const shouldPin = notes.some((n) => !n.is_pinned);

  const sharedColor: NoteColorKey =
    notes.length > 0 && notes.every((n) => n.color === notes[0].color)
      ? notes[0].color
      : 'default';
  const sharedBackground: string | null =
    notes.length > 0 && notes.every((n) => n.background === notes[0].background)
      ? notes[0].background
      : null;

  const count = selectedNoteIds.length;

  return (
    <>
      <div
        role="region"
        aria-label="Bulk actions for selected notes"
        className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-2 border-b border-keep-border bg-keep-elevated px-2 shadow-keep-card sm:px-6"
      >
        <div className="flex items-center gap-2 sm:gap-4">
          <IconButton label="Clear selection" size="lg" onClick={clearSelection}>
            <X className="h-5 w-5" />
          </IconButton>
          <span className="text-lg font-medium text-keep-text">{count} selected</span>
        </div>

        {isTrashContext ? (
          <div className="flex items-center gap-1">
            <IconButton
              label="Restore selected"
              size="lg"
              onClick={async () => {
                await restoreTrashedNotesWithToast(selectedNoteIds);
                clearSelection();
              }}
            >
              <RotateCcw className="h-5 w-5" />
            </IconButton>

            <IconButton
              label="Delete forever"
              size="lg"
              onClick={() => setIsConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-5 w-5" />
            </IconButton>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <IconButton
              label={shouldPin ? 'Pin selected' : 'Unpin selected'}
              size="lg"
              active={!shouldPin}
              onClick={() => void bulkPinNotes(selectedNoteIds, shouldPin)}
            >
              {shouldPin ? <Pin className="h-5 w-5" /> : <PinOff className="h-5 w-5" />}
            </IconButton>

            <IconButton
              label="Background options"
              size="lg"
              active={isAppearanceOpen}
              onClick={(e) => {
                setIsLabelPickerOpen(false);
                setPaletteAnchor(e.currentTarget);
                setIsAppearanceOpen((prev) => !prev);
              }}
            >
              <Palette className="h-5 w-5" />
            </IconButton>

            <IconButton
              label="Change labels"
              size="lg"
              active={isLabelPickerOpen}
              onClick={(e) => {
                setIsAppearanceOpen(false);
                setLabelAnchor(e.currentTarget);
                setIsLabelPickerOpen((prev) => !prev);
              }}
            >
              <Tag className="h-5 w-5" />
            </IconButton>

            <IconButton
              label={isArchiveContext ? 'Unarchive selected' : 'Archive selected'}
              size="lg"
              onClick={async () => {
                await bulkArchiveNotesWithUndo(selectedNoteIds, !isArchiveContext);
                clearSelection();
              }}
            >
              {isArchiveContext ? (
                <ArchiveRestore className="h-5 w-5" />
              ) : (
                <Archive className="h-5 w-5" />
              )}
            </IconButton>

            <IconButton
              label="Delete selected"
              size="lg"
              onClick={async () => {
                await bulkTrashNotesWithUndo(selectedNoteIds);
                clearSelection();
              }}
            >
              <Trash2 className="h-5 w-5" />
            </IconButton>
          </div>
        )}
      </div>

      <AppearancePicker
        isOpen={isAppearanceOpen}
        anchorEl={paletteAnchor}
        selectedColor={sharedColor}
        selectedBackground={sharedBackground}
        onSelectColor={(color) => void bulkAppearanceNotes(selectedNoteIds, { color })}
        onSelectBackground={(background) =>
          void bulkAppearanceNotes(selectedNoteIds, { background })
        }
        onClose={() => setIsAppearanceOpen(false)}
      />

      <LabelPickerPopover
        isOpen={isLabelPickerOpen}
        anchorEl={labelAnchor}
        selectedLabelIds={commonLabelIds}
        onToggleLabel={async (labelId, nextChecked) => {
          if (nextChecked) {
            await attachLabelToNotes(selectedNoteIds, labelId);
          } else {
            await detachLabelFromNotes(selectedNoteIds, labelId);
          }
        }}
        onClose={() => setIsLabelPickerOpen(false)}
      />

      <ConfirmDialog
        isOpen={isConfirmDeleteOpen}
        title={`Delete ${count === 1 ? 'note' : `${count} notes`} forever?`}
        description="Deleted notes cannot be recovered."
        confirmLabel="Delete forever"
        destructive
        onCancel={() => setIsConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setIsConfirmDeleteOpen(false);
          await deleteForeverWithToast(selectedNoteIds);
          clearSelection();
        }}
      />
    </>
  );
}
