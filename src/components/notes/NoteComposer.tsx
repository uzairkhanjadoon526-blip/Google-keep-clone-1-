'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckSquare, FileText } from 'lucide-react';
import {
  ChecklistEditor,
} from '@/components/checklists/ChecklistEditor';
import type { EditableChecklistItem } from '@/components/checklists/ChecklistRow';
import { AutoGrowTextarea } from '@/components/notes/AutoGrowTextarea';
import { IconButton } from '@/components/ui/IconButton';
import { createId } from '@/lib/db/dexie';
import { createChecklistNote } from '@/lib/db/repositories/checklistRepository';
import { createTextNote } from '@/lib/db/repositories/noteRepository';
import type { NoteType } from '@/types/domain';

interface NoteComposerProps {
  requestedMode?: 'note' | 'list' | null;
  onExpandHandled?: () => void;
}

/**
 * Google Keep inline "Take a note..." bar supporting both text notes and interactive checklists.
 */
export function NoteComposer({
  requestedMode = null,
  onExpandHandled,
}: NoteComposerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [mode, setMode] = useState<NoteType>('text');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [items, setItems] = useState<EditableChecklistItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentInputRef = useRef<HTMLTextAreaElement>(null);
  const draftRef = useRef({
    mode: 'text' as NoteType,
    title: '',
    content: '',
    items: [] as EditableChecklistItem[],
  });

  useEffect(() => {
    draftRef.current = { mode, title, content, items };
  }, [mode, title, content, items]);

  const commitAndCollapse = useCallback(async () => {
    const snapshot = draftRef.current;
    const trimmedTitle = snapshot.title.trim();

    setIsExpanded(false);
    setMode('text');
    setTitle('');
    setContent('');
    setItems([]);

    if (isSaving) return;

    if (snapshot.mode === 'checklist') {
      const nonEmptyItems = snapshot.items.filter((item) => item.text.trim().length > 0);
      if (trimmedTitle.length === 0 && nonEmptyItems.length === 0) return;

      setIsSaving(true);
      try {
        await createChecklistNote({
          title: trimmedTitle,
          items: nonEmptyItems.map((item) => ({
            text: item.text,
            is_checked: item.is_checked,
            indent_level: item.indent_level,
          })),
        });
      } finally {
        setIsSaving(false);
      }
      return;
    }

    const rawContent = snapshot.content;
    if (trimmedTitle.length === 0 && rawContent.trim().length === 0) return;

    setIsSaving(true);
    try {
      await createTextNote({
        title: trimmedTitle,
        content: rawContent.trimEnd(),
      });
    } finally {
      setIsSaving(false);
    }
  }, [isSaving]);

  useEffect(() => {
    if (!requestedMode) return;
    setIsExpanded(true);
    setMode(requestedMode === 'list' ? 'checklist' : 'text');
    const frame = window.requestAnimationFrame(() => {
      if (requestedMode === 'list') {
        titleInputRef.current?.focus();
      } else {
        contentInputRef.current?.focus();
      }
    });
    onExpandHandled?.();
    return () => window.cancelAnimationFrame(frame);
  }, [requestedMode, onExpandHandled]);

  useEffect(() => {
    if (!isExpanded) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        void commitAndCollapse();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        void commitAndCollapse();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded, commitAndCollapse]);

  const handleExpand = (nextMode: NoteType) => {
    setMode(nextMode);
    setIsExpanded(true);
    window.requestAnimationFrame(() => {
      if (nextMode === 'checklist') {
        titleInputRef.current?.focus();
      } else {
        contentInputRef.current?.focus();
      }
    });
  };

  const handleToggleMode = () => {
    if (mode === 'text') {
      const converted: EditableChecklistItem[] = content
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*(?:[-*]\s+|\[\s?\]\s+)/, '').trimEnd())
        .filter((line) => line.trim().length > 0)
        .map((text) => ({
          id: createId(),
          text,
          is_checked: false,
          indent_level: 0,
        }));
      setItems(converted);
      setContent('');
      setMode('checklist');
    } else {
      const unchecked = items.filter((i) => !i.is_checked);
      const checked = items.filter((i) => i.is_checked);
      setContent(
        [...unchecked, ...checked]
          .map((i) => (i.indent_level === 1 ? `  ${i.text}` : i.text))
          .join('\n')
      );
      setItems([]);
      setMode('text');
    }
  };

  const handleAddDraftItem = (input: {
    text: string;
    indent_level?: 0 | 1;
    afterItemId?: string;
  }): string => {
    const newItem: EditableChecklistItem = {
      id: createId(),
      text: input.text,
      is_checked: false,
      indent_level: input.indent_level ?? 0,
    };

    setItems((prev) => {
      if (!input.afterItemId) return [...prev, newItem];
      const idx = prev.findIndex((i) => i.id === input.afterItemId);
      if (idx === -1) return [...prev, newItem];
      const next = [...prev];
      next.splice(idx + 1, 0, newItem);
      return next;
    });

    return newItem.id;
  };

  const handleUpdateDraftItem = (
    id: string,
    patch: Partial<Pick<EditableChecklistItem, 'text' | 'is_checked' | 'indent_level'>>
  ) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleDeleteDraftItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleReorderDraftItems = (orderedIds: string[]) => {
    setItems((prev) => {
      const byId = new Map(prev.map((item) => [item.id, item]));
      return orderedIds
        .map((id) => byId.get(id))
        .filter((item): item is EditableChecklistItem => Boolean(item));
    });
  };

  return (
    <div ref={containerRef} className="mx-auto mb-8 w-full max-w-[600px]">
      {!isExpanded ? (
        <div className="flex h-12 w-full items-center justify-between rounded-lg border border-keep-border bg-keep-elevated pl-4 pr-2 shadow-keep-card transition-shadow hover:shadow-keep-elevated">
          <button
            type="button"
            onClick={() => handleExpand('text')}
            className="h-full flex-1 text-left text-[15px] font-medium text-keep-text-secondary focus-visible:outline-none"
          >
            Take a note...
          </button>

          <IconButton
            label="New list"
            size="md"
            onClick={() => handleExpand('checklist')}
          >
            <CheckSquare className="h-5 w-5" />
          </IconButton>
        </div>
      ) : (
        <div className="rounded-lg border border-keep-border bg-keep-elevated px-4 pb-2 pt-3 shadow-keep-elevated">
          <input
            ref={titleInputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            aria-label="Note title"
            className="mb-2.5 w-full bg-transparent text-base font-medium text-keep-text placeholder:text-keep-text-secondary focus:outline-none"
          />

          {mode === 'checklist' ? (
            <ChecklistEditor
              items={items}
              onAddItem={handleAddDraftItem}
              onUpdateItem={handleUpdateDraftItem}
              onDeleteItem={handleDeleteDraftItem}
              onReorderItems={handleReorderDraftItems}
            />
          ) : (
            <AutoGrowTextarea
              ref={contentInputRef}
              value={content}
              onValueChange={setContent}
              placeholder="Take a note..."
              aria-label="Note content"
              rows={2}
              className="text-sm leading-relaxed text-keep-text placeholder:text-keep-text-secondary"
            />
          )}

          <div className="mt-3 flex items-center justify-between">
            <IconButton
              label={mode === 'checklist' ? 'Hide checkboxes' : 'Show checkboxes'}
              size="sm"
              onClick={handleToggleMode}
            >
              {mode === 'checklist' ? (
                <FileText className="h-4 w-4" />
              ) : (
                <CheckSquare className="h-4 w-4" />
              )}
            </IconButton>

            <button
              type="button"
              onClick={() => void commitAndCollapse()}
              className="rounded px-4 py-1.5 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
