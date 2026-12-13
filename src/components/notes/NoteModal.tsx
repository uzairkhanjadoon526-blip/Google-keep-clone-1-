'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { AutoGrowTextarea } from '@/components/notes/AutoGrowTextarea';
import { IconButton } from '@/components/ui/IconButton';
import { trashNoteWithUndo } from '@/features/notes/noteActions';
import { getNoteById, updateTextNote } from '@/lib/db/repositories/noteRepository';
import { formatEditedTimestamp } from '@/lib/utils/dates';
import { useUIStore } from '@/stores/uiStore';

const AUTOSAVE_DEBOUNCE_MS = 300;

/**
 * Full-focus auto-saving Keep modal editor for viewing and editing an active note.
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

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const loadedNoteIdRef = useRef<string | null>(null);
  const draftRef = useRef({ id: '', title: '', content: '' });
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!note) return;
    if (loadedNoteIdRef.current !== note.id) {
      loadedNoteIdRef.current = note.id;
      setTitle(note.title);
      setContent(note.content);
      draftRef.current = { id: note.id, title: note.title, content: note.content };
    }
  }, [note]);

  useEffect(() => {
    if (!activeNoteId) {
      loadedNoteIdRef.current = null;
    }
  }, [activeNoteId]);

  const flushSave = useCallback(async () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const { id, title: draftTitle, content: draftContent } = draftRef.current;
    if (!id) return;
    await updateTextNote(id, { title: draftTitle, content: draftContent });
  }, []);

  const scheduleSave = useCallback(
    (nextTitle: string, nextContent: string) => {
      if (!activeNoteId) return;
      draftRef.current = { id: activeNoteId, title: nextTitle, content: nextContent };
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void updateTextNote(activeNoteId, {
          title: draftRef.current.title,
          content: draftRef.current.content,
        });
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [activeNoteId]
  );

  const handleClose = useCallback(async () => {
    await flushSave();
    closeNoteModal();
  }, [flushSave, closeNoteModal]);

  useEffect(() => {
    if (!activeNoteId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeNoteId, handleClose]);

  const handleDelete = async () => {
    if (!activeNoteId) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const idToDelete = activeNoteId;
    closeNoteModal();
    await trashNoteWithUndo(idToDelete);
  };

  if (!activeNoteId || !note) return null;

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
      <div className="flex max-h-[85dvh] w-full max-w-[600px] flex-col rounded-xl border border-keep-border bg-[var(--note-default)] shadow-keep-elevated">
        <div className="flex-1 overflow-y-auto px-5 pb-3 pt-4">
          <input
            type="text"
            value={title}
            onChange={(e) => {
              const nextTitle = e.target.value;
              setTitle(nextTitle);
              scheduleSave(nextTitle, content);
            }}
            placeholder="Title"
            aria-label="Note title"
            className="mb-3 w-full bg-transparent text-[20px] font-medium leading-snug text-keep-text placeholder:text-keep-text-secondary focus:outline-none"
          />

          <AutoGrowTextarea
            value={content}
            onValueChange={(nextContent) => {
              setContent(nextContent);
              scheduleSave(title, nextContent);
            }}
            placeholder="Note"
            aria-label="Note content"
            rows={4}
            className="min-h-[120px] text-[15px] leading-relaxed text-keep-text placeholder:text-keep-text-secondary"
          />
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-keep-border/60 px-3 py-2">
          <div className="flex items-center gap-1">
            <IconButton label="Delete note" size="sm" onClick={() => void handleDelete()}>
              <Trash2 className="h-4 w-4" />
            </IconButton>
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
      </div>
    </div>
  );
}
