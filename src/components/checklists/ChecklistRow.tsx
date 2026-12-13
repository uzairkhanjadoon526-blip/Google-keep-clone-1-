'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  CheckSquare,
  GripVertical,
  IndentDecrease,
  IndentIncrease,
  Square,
  X,
} from 'lucide-react';
import { AutoGrowTextarea } from '@/components/notes/AutoGrowTextarea';
import { cn } from '@/lib/utils/cn';

export interface EditableChecklistItem {
  id: string;
  text: string;
  is_checked: boolean;
  indent_level: 0 | 1;
}

interface ChecklistRowProps {
  item: EditableChecklistItem;
  sortable?: boolean;
  shouldFocus?: boolean;
  onFocusHandled?: () => void;
  onTextChange: (id: string, text: string) => void;
  onToggleChecked: (id: string, nextChecked: boolean) => void;
  onToggleIndent: (id: string, nextIndent: 0 | 1) => void;
  onInsertAfter: (id: string, indentLevel: 0 | 1) => void;
  onDelete: (id: string) => void;
  onBackspaceEmpty: (id: string) => void;
}

/**
 * Interactive checklist row supporting drag reordering, sub-item indentation, and keyboard navigation.
 */
export function ChecklistRow({
  item,
  sortable = false,
  shouldFocus = false,
  onFocusHandled,
  onTextChange,
  onToggleChecked,
  onToggleIndent,
  onInsertAfter,
  onDelete,
  onBackspaceEmpty,
}: ChecklistRowProps) {
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [draftText, setDraftText] = useState(item.text);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setDraftText(item.text);
    }
  }, [item.text]);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !sortable,
  });

  useEffect(() => {
    if (!shouldFocus) return;
    const frame = window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
      onFocusHandled?.();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [shouldFocus, onFocusHandled]);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onInsertAfter(item.id, item.indent_level);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      onToggleIndent(item.id, e.shiftKey ? 0 : 1);
      return;
    }

    if (e.key === 'Backspace' && draftText.length === 0) {
      e.preventDefault();
      if (item.indent_level === 1) {
        onToggleIndent(item.id, 0);
      } else {
        onBackspaceEmpty(item.id);
      }
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-start gap-1.5 rounded py-1 pr-1 transition-colors',
        item.indent_level === 1 && 'pl-6',
        isDragging && 'z-10 border border-keep-border bg-keep-elevated opacity-90'
      )}
    >
      {/* Drag Handle */}
      {sortable ? (
        <button
          type="button"
          aria-label={`Reorder "${item.text || 'list item'}"`}
          className="mt-1 flex h-6 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-keep-text-muted opacity-40 transition-opacity hover:text-keep-text group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      ) : (
        <span className="w-5 shrink-0" aria-hidden="true" />
      )}

      {/* Checkbox Toggle */}
      <button
        type="button"
        role="checkbox"
        aria-checked={item.is_checked}
        aria-label={item.is_checked ? `Uncheck ${item.text || 'item'}` : `Check ${item.text || 'item'}`}
        onClick={() => onToggleChecked(item.id, !item.is_checked)}
        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
      >
        {item.is_checked ? (
          <CheckSquare className="h-4 w-4 text-keep-text-secondary" />
        ) : (
          <Square className="h-4 w-4" />
        )}
      </button>

      {/* Item Text */}
      <AutoGrowTextarea
        ref={inputRef}
        value={draftText}
        onValueChange={(value) => {
          setDraftText(value);
          onTextChange(item.id, value);
        }}
        onKeyDown={handleKeyDown}
        placeholder="List item"
        aria-label="List item text"
        rows={1}
        className={cn(
          'mt-0.5 min-w-0 flex-1 text-sm leading-6 text-keep-text placeholder:text-keep-text-muted',
          item.is_checked && 'text-keep-text-secondary line-through'
        )}
      />

      {/* Row Actions: Indent/Outdent + Delete */}
      <div className="flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        {!item.is_checked ? (
          <button
            type="button"
            aria-label={item.indent_level === 1 ? 'Outdent item' : 'Indent item'}
            title={item.indent_level === 1 ? 'Outdent item (Shift+Tab)' : 'Indent item (Tab)'}
            onClick={() => onToggleIndent(item.id, item.indent_level === 1 ? 0 : 1)}
            className="flex h-7 w-7 items-center justify-center rounded-full text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
          >
            {item.indent_level === 1 ? (
              <IndentDecrease className="h-3.5 w-3.5" />
            ) : (
              <IndentIncrease className="h-3.5 w-3.5" />
            )}
          </button>
        ) : null}

        <button
          type="button"
          aria-label="Remove item"
          title="Remove item"
          onClick={() => onDelete(item.id)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
