import { createId, db, LOCAL_USER_ID, nowIso } from '@/lib/db/dexie';
import { enqueueOutbox } from '@/lib/db/outbox';
import type { NoteColorKey } from '@/lib/constants/colors';
import type { ChecklistItem, Note } from '@/types/domain';

export const NOTE_SORT_STEP = 1024;

export async function getTopNoteSortOrder(): Promise<number> {
  const first = await db.notes.orderBy('sort_order').first();
  if (!first) return 0;
  return first.sort_order - NOTE_SORT_STEP;
}

export interface CreateTextNoteInput {
  title?: string;
  content?: string;
  color?: NoteColorKey;
  background?: string | null;
}

export interface UpdateTextNoteInput {
  title?: string;
  content?: string;
}

/**
 * Persists a new core text note locally in IndexedDB and records an outbox mutation.
 */
export async function createTextNote(input: CreateTextNoteInput): Promise<Note> {
  const timestamp = nowIso();
  const note: Note = {
    id: createId(),
    user_id: LOCAL_USER_ID,
    type: 'text',
    title: input.title ?? '',
    content: input.content ?? '',
    color: input.color ?? 'default',
    background: input.background ?? null,
    is_pinned: false,
    is_archived: false,
    is_trashed: false,
    trashed_at: null,
    sort_order: await getTopNoteSortOrder(),
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    await db.notes.put(note);
    await enqueueOutbox('notes', note.id, 'upsert', { ...note });
  });

  return note;
}

/**
 * Updates an existing note's title or content and updates `updated_at`.
 */
export async function updateTextNote(
  id: string,
  patch: UpdateTextNoteInput
): Promise<Note | null> {
  let updated: Note | null = null;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const existing = await db.notes.get(id);
    if (!existing || existing.deleted_at) return;

    const nextTitle = patch.title !== undefined ? patch.title : existing.title;
    const nextContent = patch.content !== undefined ? patch.content : existing.content;
    if (nextTitle === existing.title && nextContent === existing.content) {
      updated = existing;
      return;
    }

    updated = {
      ...existing,
      title: nextTitle,
      content: nextContent,
      updated_at: nowIso(),
    };

    await db.notes.put(updated);
    await enqueueOutbox('notes', id, 'upsert', { ...updated });
  });

  return updated;
}

/**
 * Moves a note to Trash and returns its prior state for undo support.
 */
export async function moveNoteToTrash(id: string): Promise<Note | null> {
  let previousState: Note | null = null;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const existing = await db.notes.get(id);
    if (!existing || existing.deleted_at || existing.is_trashed) return;

    previousState = { ...existing };
    const timestamp = nowIso();
    const trashed: Note = {
      ...existing,
      is_trashed: true,
      is_pinned: false,
      trashed_at: timestamp,
      updated_at: timestamp,
    };

    await db.notes.put(trashed);
    await enqueueOutbox('notes', id, 'upsert', { ...trashed });
  });

  return previousState;
}

/**
 * Restores a note from Trash back to its previous pinned/archived state.
 */
export async function restoreNoteSnapshot(previous: Note): Promise<void> {
  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const current = await db.notes.get(previous.id);
    if (!current) return;

    const restored: Note = {
      ...current,
      is_trashed: previous.is_trashed,
      is_pinned: previous.is_pinned,
      is_archived: previous.is_archived,
      trashed_at: previous.trashed_at,
      updated_at: nowIso(),
    };

    await db.notes.put(restored);
    await enqueueOutbox('notes', previous.id, 'upsert', { ...restored });
  });
}

/**
 * Queries active (non-archived, non-trashed, non-deleted) notes ordered by `sort_order`.
 */
export async function listActiveNotes(): Promise<Note[]> {
  const notes = await db.notes.orderBy('sort_order').toArray();
  return notes.filter((note) => !note.deleted_at && !note.is_trashed && !note.is_archived);
}

/**
 * Fetches a single non-deleted note by ID.
 */
export async function getNoteById(id: string): Promise<Note | undefined> {
  const note = await db.notes.get(id);
  if (!note || note.deleted_at) return undefined;
  return note;
}

/**
 * Updates a note's color and/or background theme and records an outbox mutation.
 */
export async function updateNoteAppearance(
  id: string,
  patch: { color?: NoteColorKey; background?: string | null }
): Promise<Note | null> {
  let updated: Note | null = null;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const existing = await db.notes.get(id);
    if (!existing || existing.deleted_at) return;

    const nextColor = patch.color !== undefined ? patch.color : existing.color;
    const nextBackground =
      patch.background !== undefined ? patch.background : existing.background;

    if (nextColor === existing.color && nextBackground === existing.background) {
      updated = existing;
      return;
    }

    updated = {
      ...existing,
      color: nextColor,
      background: nextBackground,
      updated_at: nowIso(),
    };

    await db.notes.put(updated);
    await enqueueOutbox('notes', id, 'upsert', { ...updated });
  });

  return updated;
}

/**
 * Creates a full copy of a text or checklist note (including checklist rows, color, and background).
 */
export async function duplicateNote(sourceNoteId: string): Promise<Note | null> {
  const source = await db.notes.get(sourceNoteId);
  if (!source || source.deleted_at) return null;

  const timestamp = nowIso();
  const copiedNoteId = createId();
  const sortOrder = await getTopNoteSortOrder();

  const copiedNote: Note = {
    ...source,
    id: copiedNoteId,
    is_pinned: false,
    is_archived: false,
    is_trashed: false,
    trashed_at: null,
    sort_order: sortOrder,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  await db.transaction('rw', db.notes, db.checklist_items, db.sync_outbox, async () => {
    await db.notes.put(copiedNote);
    await enqueueOutbox('notes', copiedNote.id, 'upsert', { ...copiedNote });

    if (source.type === 'checklist') {
      const sourceItems = (
        await db.checklist_items.where('note_id').equals(sourceNoteId).toArray()
      )
        .filter((item) => !item.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order);

      const copiedItems: ChecklistItem[] = sourceItems.map((item) => ({
        ...item,
        id: createId(),
        note_id: copiedNoteId,
        created_at: timestamp,
        updated_at: timestamp,
        deleted_at: null,
      }));

      if (copiedItems.length > 0) {
        await db.checklist_items.bulkPut(copiedItems);
        for (const item of copiedItems) {
          await enqueueOutbox('checklist_items', item.id, 'upsert', { ...item });
        }
      }
    }
  });

  return copiedNote;
}
