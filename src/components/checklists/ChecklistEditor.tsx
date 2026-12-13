'use client';

import React, { useCallback, useMemo, useState } from 'react';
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
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import {
  ChecklistRow,
  type EditableChecklistItem,
} from '@/components/checklists/ChecklistRow';

interface ChecklistEditorProps {
  items: EditableChecklistItem[];
  onAddItem: (input: {
    text: string;
    indent_level?: 0 | 1;
    afterItemId?: string;
  }) => Promise<string | void> | string | void;
  onUpdateItem: (
    id: string,
    patch: Partial<Pick<EditableChecklistItem, 'text' | 'is_checked' | 'indent_level'>>
  ) => Promise<void> | void;
  onDeleteItem: (id: string) => Promise<void> | void;
  onReorderItems: (orderedIds: string[]) => Promise<void> | void;
}

/**
 * Reusable Google Keep checklist editor with drag-and-drop sorting, "+ List item" input,
 * sub-item indentation, and collapsible "Checked items" section.
 */
export function ChecklistEditor({
  items,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onReorderItems,
}: ChecklistEditorProps) {
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const [newItemDraft, setNewItemDraft] = useState('');
  const [isCheckedExpanded, setIsCheckedExpanded] = useState(true);

  const uncheckedItems = useMemo(
    () => items.filter((item) => !item.is_checked),
    [items]
  );
  const checkedItems = useMemo(
    () => items.filter((item) => item.is_checked),
    [items]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = uncheckedItems.findIndex((i) => i.id === active.id);
    const newIndex = uncheckedItems.findIndex((i) => i.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reorderedUnchecked = arrayMove(uncheckedItems, oldIndex, newIndex);
    const combinedIds = [
      ...reorderedUnchecked.map((i) => i.id),
      ...checkedItems.map((i) => i.id),
    ];
    void onReorderItems(combinedIds);
  };

  const handleInsertAfter = useCallback(
    async (afterItemId: string, indentLevel: 0 | 1) => {
      const createdId = await onAddItem({
        text: '',
        indent_level: indentLevel,
        afterItemId,
      });
      if (typeof createdId === 'string') {
        setFocusedItemId(createdId);
      }
    },
    [onAddItem]
  );

  const handleBackspaceEmpty = useCallback(
    async (id: string) => {
      const idx = uncheckedItems.findIndex((item) => item.id === id);
      const prevId = idx > 0 ? uncheckedItems[idx - 1].id : null;
      await onDeleteItem(id);
      if (prevId) {
        setFocusedItemId(prevId);
      }
    },
    [uncheckedItems, onDeleteItem]
  );

  const handleNewDraftChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (!value) {
      setNewItemDraft('');
      return;
    }
    setNewItemDraft('');
    const createdId = await onAddItem({ text: value, indent_level: 0 });
    if (typeof createdId === 'string') {
      setFocusedItemId(createdId);
    }
  };

  const handleFocusHandled = useCallback(() => {
    setFocusedItemId(null);
  }, []);

  return (
    <div className="flex flex-col">
      {/* Unchecked Items (Sortable) */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={uncheckedItems.map((i) => i.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex flex-col">
            {uncheckedItems.map((item) => (
              <ChecklistRow
                key={item.id}
                item={item}
                sortable
                shouldFocus={focusedItemId === item.id}
                onFocusHandled={handleFocusHandled}
                onTextChange={(id, text) => void onUpdateItem(id, { text })}
                onToggleChecked={(id, is_checked) =>
                  void onUpdateItem(id, { is_checked })
                }
                onToggleIndent={(id, indent_level) =>
                  void onUpdateItem(id, { indent_level })
                }
                onInsertAfter={(id, indentLevel) =>
                  void handleInsertAfter(id, indentLevel)
                }
                onDelete={(id) => void onDeleteItem(id)}
                onBackspaceEmpty={(id) => void handleBackspaceEmpty(id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* Inline "+ List item" Input */}
      <div className="flex items-center gap-1.5 border-t border-transparent py-1.5 pl-6 pr-2">
        <Plus className="h-4 w-4 shrink-0 text-keep-text-secondary" aria-hidden="true" />
        <input
          type="text"
          value={newItemDraft}
          onChange={(e) => void handleNewDraftChange(e)}
          placeholder="List item"
          aria-label="Add list item"
          className="w-full bg-transparent text-sm text-keep-text placeholder:text-keep-text-secondary focus:outline-none"
        />
      </div>

      {/* Collapsible Checked Items Section */}
      {checkedItems.length > 0 ? (
        <div className="mt-2 border-t border-keep-border/70 pt-2">
          <button
            type="button"
            onClick={() => setIsCheckedExpanded((prev) => !prev)}
            className="mb-1 flex items-center gap-2 rounded px-1.5 py-1 text-xs font-medium text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
          >
            {isCheckedExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <span>
              {checkedItems.length} Checked item{checkedItems.length === 1 ? '' : 's'}
            </span>
          </button>

          {isCheckedExpanded ? (
            <div className="flex flex-col">
              {checkedItems.map((item) => (
                <ChecklistRow
                  key={item.id}
                  item={item}
                  onTextChange={(id, text) => void onUpdateItem(id, { text })}
                  onToggleChecked={(id, is_checked) =>
                    void onUpdateItem(id, { is_checked })
                  }
                  onToggleIndent={(id, indent_level) =>
                    void onUpdateItem(id, { indent_level })
                  }
                  onInsertAfter={(id, indentLevel) =>
                    void handleInsertAfter(id, indentLevel)
                  }
                  onDelete={(id) => void onDeleteItem(id)}
                  onBackspaceEmpty={(id) => void handleBackspaceEmpty(id)}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
