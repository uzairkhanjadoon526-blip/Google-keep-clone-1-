import { createId, db, LOCAL_USER_ID, nowIso } from '@/lib/db/dexie';
import { enqueueOutbox } from '@/lib/db/outbox';
import { getTopNoteSortOrder } from '@/lib/db/repositories/noteRepository';
import type { NoteColorKey } from '@/lib/constants/colors';
import type { ChecklistItem, Note, NoteLabel } from '@/types/domain';

const ITEM_SORT_STEP = 1024;

export interface ChecklistDraftItem {
  text: string;
  is_checked?: boolean;
  indent_level?: 0 | 1;
}

export interface CreateChecklistNoteInput {
  title?: string;
  color?: NoteColorKey;
  background?: string | null;
  is_pinned?: boolean;
  labelIds?: string[];
  items: ChecklistDraftItem[];
  reminder_at?: string | null;
}

async function touchParentNote(noteId: string, timestamp: string): Promise<void> {
  const note = await db.notes.get(noteId);
  if (!note || note.deleted_at) return;
  const updated: Note = { ...note, updated_at: timestamp };
  await db.notes.put(updated);
  await enqueueOutbox('notes', noteId, 'upsert', { ...updated });
}

/**
 * Lists active checklist items for a single note ordered by `sort_order`.
 */
export async function listChecklistItems(noteId: string): Promise<ChecklistItem[]> {
  const items = await db.checklist_items
    .where('note_id')
    .equals(noteId)
    .filter((item) => item.user_id === LOCAL_USER_ID)
    .toArray();
  return items
    .filter((item) => !item.deleted_at)
    .sort((a, b) => a.sort_order - b.sort_order);
}

/**
 * Batch-fetches active checklist items keyed by `note_id` to avoid per-card query waterfalls.
 */
export async function listChecklistItemsByNoteIds(
  noteIds: string[]
): Promise<Record<string, ChecklistItem[]>> {
  if (noteIds.length === 0) return {};

  const items = await db.checklist_items
    .where('note_id')
    .anyOf(noteIds)
    .filter((item) => item.user_id === LOCAL_USER_ID)
    .toArray();
  const grouped: Record<string, ChecklistItem[]> = {};

  for (const item of items) {
    if (item.deleted_at) continue;
    if (!grouped[item.note_id]) {
      grouped[item.note_id] = [];
    }
    grouped[item.note_id].push(item);
  }

  for (const id of Object.keys(grouped)) {
    grouped[id].sort((a, b) => a.sort_order - b.sort_order);
  }

  return grouped;
}

/**
 * Creates a checklist note and its initial items atomically.
 */
export async function createChecklistNote(input: CreateChecklistNoteInput): Promise<Note> {
  const timestamp = nowIso();
  const noteId = createId();
  const note: Note = {
    id: noteId,
    user_id: LOCAL_USER_ID,
    type: 'checklist',
    title: input.title ?? '',
    content: '',
    color: input.color ?? 'default',
    background: input.background ?? null,
    is_pinned: Boolean(input.is_pinned),
    is_archived: false,
    is_trashed: false,
    trashed_at: null,
    reminder_at: input.reminder_at ?? null,
    sort_order: await getTopNoteSortOrder(),
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  const checklistRows: ChecklistItem[] = input.items.map((item, idx) => ({
    id: createId(),
    note_id: noteId,
    user_id: LOCAL_USER_ID,
    text: item.text,
    is_checked: Boolean(item.is_checked),
    indent_level: item.indent_level ?? 0,
    sort_order: (idx + 1) * ITEM_SORT_STEP,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  }));

  const uniqueLabelIds = Array.from(new Set(input.labelIds ?? []));

  await db.transaction(
    'rw',
    db.notes,
    db.checklist_items,
    db.note_labels,
    db.sync_outbox,
    async () => {
      await db.notes.put(note);
      await enqueueOutbox('notes', note.id, 'upsert', { ...note });

      for (const labelId of uniqueLabelIds) {
        const edge: NoteLabel = {
          note_id: noteId,
          label_id: labelId,
          user_id: LOCAL_USER_ID,
          created_at: timestamp,
          deleted_at: null,
        };
        await db.note_labels.put(edge);
        await enqueueOutbox('note_labels', `${noteId}:${labelId}`, 'upsert', { ...edge });
      }

      if (checklistRows.length > 0) {
        await db.checklist_items.bulkPut(checklistRows);
        for (const row of checklistRows) {
          await enqueueOutbox('checklist_items', row.id, 'upsert', { ...row });
        }
      }
    }
  );

  return note;
}

/**
 * Appends or inserts a checklist item for an existing note and updates parent note timestamp.
 */
export async function addChecklistItem(
  noteId: string,
  input: ChecklistDraftItem & { afterItemId?: string }
): Promise<ChecklistItem> {
  const timestamp = nowIso();
  const existingItems = await listChecklistItems(noteId);

  let sortOrder =
    existingItems.length > 0
      ? existingItems[existingItems.length - 1].sort_order + ITEM_SORT_STEP
      : ITEM_SORT_STEP;

  if (input.afterItemId) {
    const afterIndex = existingItems.findIndex((item) => item.id === input.afterItemId);
    if (afterIndex !== -1) {
      const current = existingItems[afterIndex];
      const next = existingItems[afterIndex + 1];
      sortOrder = next
        ? (current.sort_order + next.sort_order) / 2
        : current.sort_order + ITEM_SORT_STEP;
    }
  }

  const item: ChecklistItem = {
    id: createId(),
    note_id: noteId,
    user_id: LOCAL_USER_ID,
    text: input.text,
    is_checked: Boolean(input.is_checked),
    indent_level: input.indent_level ?? 0,
    sort_order: sortOrder,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    await db.checklist_items.put(item);
    await enqueueOutbox('checklist_items', item.id, 'upsert', { ...item });
    await touchParentNote(noteId, timestamp);
  });

  return item;
}

/**
 * Updates text, checked status, or indentation level on a checklist item.
 */
export async function updateChecklistItem(
  itemId: string,
  patch: Partial<Pick<ChecklistItem, 'text' | 'is_checked' | 'indent_level'>>
): Promise<ChecklistItem | null> {
  let updated: ChecklistItem | null = null;

  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    const existing = await db.checklist_items.get(itemId);
    if (!existing || existing.deleted_at) return;

    const nextText = patch.text !== undefined ? patch.text : existing.text;
    const nextChecked = patch.is_checked !== undefined ? patch.is_checked : existing.is_checked;
    const nextIndent =
      patch.indent_level !== undefined ? patch.indent_level : existing.indent_level;

    if (
      nextText === existing.text &&
      nextChecked === existing.is_checked &&
      nextIndent === existing.indent_level
    ) {
      updated = existing;
      return;
    }

    const timestamp = nowIso();
    updated = {
      ...existing,
      text: nextText,
      is_checked: nextChecked,
      indent_level: nextIndent,
      updated_at: timestamp,
    };

    await db.checklist_items.put(updated);
    await enqueueOutbox('checklist_items', itemId, 'upsert', { ...updated });
    await touchParentNote(existing.note_id, timestamp);
  });

  return updated;
}

/**
 * Soft-deletes a checklist item with tombstone tracking.
 */
export async function deleteChecklistItem(itemId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    const existing = await db.checklist_items.get(itemId);
    if (!existing || existing.deleted_at) return;

    const timestamp = nowIso();
    const deleted: ChecklistItem = {
      ...existing,
      deleted_at: timestamp,
      updated_at: timestamp,
    };

    await db.checklist_items.put(deleted);
    await enqueueOutbox('checklist_items', itemId, 'delete', { ...deleted });
    await touchParentNote(existing.note_id, timestamp);
  });
}

/**
 * Persists a reordered sequence of checklist item IDs with clean spaced `sort_order` values.
 */
export async function reorderChecklistItems(
  noteId: string,
  orderedIds: string[]
): Promise<void> {
  if (orderedIds.length === 0) return;

  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    const items = await db.checklist_items.where('note_id').equals(noteId).toArray();
    const byId = new Map(items.filter((i) => !i.deleted_at).map((i) => [i.id, i]));
    const timestamp = nowIso();

    let orderCounter = ITEM_SORT_STEP;
    for (const id of orderedIds) {
      const item = byId.get(id);
      if (!item) continue;
      if (item.sort_order !== orderCounter) {
        const updated: ChecklistItem = {
          ...item,
          sort_order: orderCounter,
          updated_at: timestamp,
        };
        await db.checklist_items.put(updated);
        await enqueueOutbox('checklist_items', id, 'upsert', { ...updated });
      }
      orderCounter += ITEM_SORT_STEP;
    }

    await touchParentNote(noteId, timestamp);
  });
}

/**
 * Unchecks all checked items on a checklist note.
 */
export async function uncheckAllItems(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    const items = await db.checklist_items.where('note_id').equals(noteId).toArray();
    const timestamp = nowIso();
    let changed = false;

    for (const item of items) {
      if (!item.deleted_at && item.is_checked) {
        const updated: ChecklistItem = {
          ...item,
          is_checked: false,
          updated_at: timestamp,
        };
        await db.checklist_items.put(updated);
        await enqueueOutbox('checklist_items', item.id, 'upsert', { ...updated });
        changed = true;
      }
    }

    if (changed) {
      await touchParentNote(noteId, timestamp);
    }
  });
}

/**
 * Soft-deletes all checked items on a checklist note.
 */
export async function deleteCheckedItems(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    const items = await db.checklist_items.where('note_id').equals(noteId).toArray();
    const timestamp = nowIso();
    let changed = false;

    for (const item of items) {
      if (!item.deleted_at && item.is_checked) {
        const deleted: ChecklistItem = {
          ...item,
          deleted_at: timestamp,
          updated_at: timestamp,
        };
        await db.checklist_items.put(deleted);
        await enqueueOutbox('checklist_items', item.id, 'delete', { ...deleted });
        changed = true;
      }
    }

    if (changed) {
      await touchParentNote(noteId, timestamp);
    }
  });
}

/**
 * Converts a plain text note into an interactive checklist by splitting lines into items.
 */
export async function convertTextToChecklist(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    const note = await db.notes.get(noteId);
    if (!note || note.deleted_at || note.type === 'checklist') return;

    const timestamp = nowIso();
    const lines = note.content
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*]\s+|\[\s?\]\s+)/, '').trimEnd())
      .filter((line) => line.trim().length > 0);

    const newItems: ChecklistItem[] = lines.map((text, index) => ({
      id: createId(),
      note_id: noteId,
      user_id: note.user_id,
      text,
      is_checked: false,
      indent_level: 0,
      sort_order: (index + 1) * ITEM_SORT_STEP,
      created_at: timestamp,
      updated_at: timestamp,
      deleted_at: null,
    }));

    const updatedNote: Note = {
      ...note,
      type: 'checklist',
      content: '',
      updated_at: timestamp,
    };

    await db.notes.put(updatedNote);
    await enqueueOutbox('notes', noteId, 'upsert', { ...updatedNote });

    if (newItems.length > 0) {
      await db.checklist_items.bulkPut(newItems);
      for (const item of newItems) {
        await enqueueOutbox('checklist_items', item.id, 'upsert', { ...item });
      }
    }
  });
}

/**
 * Converts a checklist note back into plain text and soft-deletes its checklist rows.
 */
export async function convertChecklistToText(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    const note = await db.notes.get(noteId);
    if (!note || note.deleted_at || note.type === 'text') return;

    const timestamp = nowIso();
    const items = (await db.checklist_items.where('note_id').equals(noteId).toArray())
      .filter((item) => !item.deleted_at)
      .sort((a, b) => a.sort_order - b.sort_order);

    const unchecked = items.filter((item) => !item.is_checked);
    const checked = items.filter((item) => item.is_checked);
    const content = [...unchecked, ...checked]
      .map((item) => (item.indent_level === 1 ? `  ${item.text}` : item.text))
      .join('\n');

    for (const item of items) {
      const deleted: ChecklistItem = {
        ...item,
        deleted_at: timestamp,
        updated_at: timestamp,
      };
      await db.checklist_items.put(deleted);
      await enqueueOutbox('checklist_items', item.id, 'delete', { ...deleted });
    }

    const updatedNote: Note = {
      ...note,
      type: 'text',
      content,
      updated_at: timestamp,
    };

    await db.notes.put(updatedNote);
    await enqueueOutbox('notes', noteId, 'upsert', { ...updatedNote });
  });
}
