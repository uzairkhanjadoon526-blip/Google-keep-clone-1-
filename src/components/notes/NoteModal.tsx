'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MoreVertical, Palette, Trash2 } from 'lucide-react';
import { ChecklistEditor } from '@/components/checklists/ChecklistEditor';
import { AppearancePicker } from '@/components/notes/AppearancePicker';
import { AutoGrowTextarea } from '@/components/notes/AutoGrowTextarea';
import { NoteBackgroundLayer } from '@/components/notes/NoteBackgroundLayer';
import { IconButton } from '@/components/ui/IconButton';
import { duplicateNoteWithToast, trashNoteWithUndo } from '@/features/notes/noteActions';
import { getNoteColorCssVar } from '@/lib/constants/colors';
import {
  addChecklistItem,
  convertChecklistToText,
  convertTextToChecklist,
  deleteChecklistItem,
  deleteCheckedItems,
  listChecklistItems,
  reorderChecklistItems,
  uncheckAllItems,
  updateChecklistItem,
} from '@/lib/db/repositories/checklistRepository';
import {
  getNoteById,
  updateNoteAppearance,
  updateTextNote,
} from '@/lib/db/repositories/noteRepository';
import { formatEditedTimestamp } from '@/lib/utils/dates';
import { cn } from '@/lib/utils/cn';
import { useUIStore } from '@/stores/uiStore';

const AUTOSAVE_DEBOUNCE_MS = 300;

/**
 * Full-focus auto-saving Keep modal editor supporting text, checklists, colors, themes, and copy.
 */
export function NoteModal() {
  const activeNoteId = useUIStore((s) => s.activeNoteId);
  const closeNoteModal = useUIStore((s) => s.closeNoteModal);

  const note = useLiveQuery(
    async () => {
      if (typeof window === 'undefined' || !activeNoteId) return undefined;
      return getNoteById(activeNoteId);
    },
    [activeNoteId]
  );

  const checklistItems = useLiveQuery(
    async () => {
      if (typeof window === 'undefined' || !activeNoteId) return [];
      return listChecklistItems(activeNoteId);
    },
    [activeNoteId]
  );

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [paletteAnchor, setPaletteAnchor] = useState<HTMLButtonElement | null>(null);

  const loadedNoteKeyRef = useRef<string | null>(null);
  const draftRef = useRef({ id: '', title: '', content: '' });
  const timerRef = useRef<number | null>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!note) return;
    const key = `${note.id}:${note.type}`;
    if (loadedNoteKeyRef.current !== key) {
      loadedNoteKeyRef.current = key;
      setTitle(note.title);
      setContent(note.content);
      draftRef.current = { id: note.id, title: note.title, content: note.content };
    }
  }, [note]);

  useEffect(() => {
    if (!activeNoteId) {
      loadedNoteKeyRef.current = null;
      setIsMoreOpen(false);
      setIsAppearanceOpen(false);
    }
  }, [activeNoteId]);

  useEffect(() => {
    if (!isMoreOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isMoreOpen]);

  const flushSave = useCallback(async () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const { id, title: draftTitle, content: draftContent } = draftRef.current;
    if (!id) return;
    if (note?.type === 'checklist') {
      await updateTextNote(id, { title: draftTitle });
    } else {
      await updateTextNote(id, { title: draftTitle, content: draftContent });
    }
  }, [note?.type]);

  const scheduleSave = useCallback(
    (nextTitle: string, nextContent: string, noteType: 'text' | 'checklist') => {
      if (!activeNoteId) return;
      draftRef.current = { id: activeNoteId, title: nextTitle, content: nextContent };
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (noteType === 'checklist') {
          void updateTextNote(activeNoteId, { title: draftRef.current.title });
        } else {
          void updateTextNote(activeNoteId, {
            title: draftRef.current.title,
            content: draftRef.current.content,
          });
        }
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [activeNoteId]
  );

  const handleClose = useCallback(async () => {
    await flushSave();
    setIsMoreOpen(false);
    setIsAppearanceOpen(false);
    closeNoteModal();
  }, [flushSave, closeNoteModal]);

  useEffect(() => {
    if (!activeNoteId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isAppearanceOpen) {
          setIsAppearanceOpen(false);
        } else if (isMoreOpen) {
          setIsMoreOpen(false);
        } else {
          void handleClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeNoteId, isAppearanceOpen, isMoreOpen, handleClose]);

  const handleDelete = async () => {
    if (!activeNoteId) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const idToDelete = activeNoteId;
    setIsMoreOpen(false);
    setIsAppearanceOpen(false);
    closeNoteModal();
    await trashNoteWithUndo(idToDelete);
  };

  const handleDuplicate = async () => {
    if (!note) return;
    setIsMoreOpen(false);
    await flushSave();
    await duplicateNoteWithToast(note.id);
  };

  const handleToggleChecklistMode = async () => {
    if (!note) return;
    setIsMoreOpen(false);
    await flushSave();
    if (note.type === 'text') {
      await convertTextToChecklist(note.id);
    } else {
      await convertChecklistToText(note.id);
    }
  };

  if (!activeNoteId || !note) return null;

  const isChecklist = note.type === 'checklist';
  const items = checklistItems ?? [];
  const hasCheckedItems = items.some((item) => item.is_checked);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ? `Edit note ${title}` : 'Edit note'}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          void handleClose();
        }
      }}
    >
      <div
        style={{ backgroundColor: getNoteColorCssVar(note.color) }}
        className={cn(
          'relative flex max-h-[85dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-xl border shadow-keep-elevated transition-colors',
          note.color === 'default'
            ? 'border-keep-border'
            : 'border-transparent dark:border-white/10'
        )}
      >
        <NoteBackgroundLayer background={note.background} />

        <div className="relative z-10 flex-1 overflow-y-auto px-5 pb-3 pt-4">
          <input
            type="text"
            value={title}
            onChange={(e) => {
              const nextTitle = e.target.value;
              setTitle(nextTitle);
              scheduleSave(nextTitle, content, note.type);
            }}
            placeholder="Title"
            aria-label="Note title"
            className="mb-3 w-full bg-transparent text-[20px] font-medium leading-snug text-keep-text placeholder:text-keep-text-secondary focus:outline-none"
          />

          {isChecklist ? (
            <ChecklistEditor
              items={items}
              onAddItem={async (input) => {
                const created = await addChecklistItem(note.id, input);
                return created.id;
              }}
              onUpdateItem={async (id, patch) => {
                await updateChecklistItem(id, patch);
              }}
              onDeleteItem={async (id) => {
                await deleteChecklistItem(id);
              }}
              onReorderItems={async (orderedIds) => {
                await reorderChecklistItems(note.id, orderedIds);
              }}
            />
          ) : (
            <AutoGrowTextarea
              value={content}
              onValueChange={(nextContent) => {
                setContent(nextContent);
                scheduleSave(title, nextContent, note.type);
              }}
              placeholder="Note"
              aria-label="Note content"
              rows={4}
              className="min-h-[120px] text-[15px] leading-relaxed text-keep-text placeholder:text-keep-text-secondary"
            />
          )}
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2 border-t border-keep-border/50 px-3 py-2">
          <div className="relative flex items-center gap-1" ref={moreMenuRef}>
            <IconButton
              label="Background options"
              size="sm"
              active={isAppearanceOpen}
              onClick={(e) => {
                setIsMoreOpen(false);
                setPaletteAnchor(e.currentTarget);
                setIsAppearanceOpen((prev) => !prev);
              }}
            >
              <Palette className="h-4 w-4" />
            </IconButton>

            <IconButton label="Delete note" size="sm" onClick={() => void handleDelete()}>
              <Trash2 className="h-4 w-4" />
            </IconButton>

            <IconButton
              label="More options"
              size="sm"
              onClick={() => {
                setIsAppearanceOpen(false);
                setIsMoreOpen((prev) => !prev);
              }}
            >
              <MoreVertical className="h-4 w-4" />
            </IconButton>

            {isMoreOpen ? (
              <div
                role="menu"
                className="absolute bottom-10 left-0 z-50 min-w-[190px] rounded-lg border border-keep-border bg-keep-elevated py-1.5 shadow-keep-elevated"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleDuplicate()}
                  className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                >
                  Make a copy
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleToggleChecklistMode()}
                  className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                >
                  {isChecklist ? 'Hide checkboxes' : 'Show checkboxes'}
                </button>

                {isChecklist && hasCheckedItems ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreOpen(false);
                        void uncheckAllItems(note.id);
                      }}
                      className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                    >
                      Uncheck all items
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreOpen(false);
                        void deleteCheckedItems(note.id);
                      }}
                      className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                    >
                      Delete checked items
                    </button>
                  </>
                ) : null}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleDelete()}
                  className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                >
                  Delete note
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-keep-text-secondary">
              {formatEditedTimestamp(note.updated_at)}
            </span>
            <button
              type="button"
              onClick={() => void handleClose()}
              className="rounded px-4 py-1.5 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
            >
              Close
            </button>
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
      </div>
    </div>
  );
}
