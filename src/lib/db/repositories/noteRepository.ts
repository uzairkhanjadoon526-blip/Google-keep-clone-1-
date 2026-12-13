import { createId, db, LOCAL_USER_ID, nowIso } from '@/lib/db/dexie';
import { enqueueOutbox } from '@/lib/db/outbox';
import type { NoteColorKey } from '@/lib/constants/colors';
import type { ChecklistItem, Note, NoteLabel } from '@/types/domain';

export const NOTE_SORT_STEP = 1024;
const TRASH_RETENTION_DAYS = 7;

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
  is_pinned?: boolean;
  labelIds?: string[];
  reminder_at?: string | null;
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

  const uniqueLabelIds = Array.from(new Set(input.labelIds ?? []));

  await db.transaction('rw', db.notes, db.note_labels, db.sync_outbox, async () => {
    await db.notes.put(note);
    await enqueueOutbox('notes', note.id, 'upsert', { ...note });

    for (const labelId of uniqueLabelIds) {
      const edge: NoteLabel = {
        note_id: note.id,
        label_id: labelId,
        user_id: LOCAL_USER_ID,
        created_at: timestamp,
        deleted_at: null,
      };
      await db.note_labels.put(edge);
      await enqueueOutbox('note_labels', `${note.id}:${labelId}`, 'upsert', { ...edge });
    }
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
    if (!existing || existing.deleted_at || existing.is_trashed) return;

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
 * Toggles a note's pinned state (pinning an archived note restores it to the main feed).
 */
export async function togglePinNote(id: string): Promise<Note | null> {
  let updated: Note | null = null;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const existing = await db.notes.get(id);
    if (!existing || existing.deleted_at || existing.is_trashed) return;

    const nextPinned = !existing.is_pinned;
    updated = {
      ...existing,
      is_pinned: nextPinned,
      is_archived: nextPinned ? false : existing.is_archived,
      updated_at: nowIso(),
    };

    await db.notes.put(updated);
    await enqueueOutbox('notes', id, 'upsert', { ...updated });
  });

  return updated;
}

/**
 * Archives or unarchives a note and returns its prior snapshot for Undo support.
 */
export async function setNoteArchived(
  id: string,
  archived: boolean
): Promise<Note | null> {
  let previous: Note | null = null;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const existing = await db.notes.get(id);
    if (!existing || existing.deleted_at || existing.is_trashed) return;
    if (existing.is_archived === archived) return;

    previous = { ...existing };
    const next: Note = {
      ...existing,
      is_archived: archived,
      is_pinned: archived ? false : existing.is_pinned,
      updated_at: nowIso(),
    };

    await db.notes.put(next);
    await enqueueOutbox('notes', id, 'upsert', { ...next });
  });

  return previous;
}

/**
 * Moves a note to Trash and returns its prior state for undo support.
 */
export async function moveNoteToTrash(id: string): Promise<Note | null> {
  const snapshots = await bulkMoveNotesToTrash([id]);
  return snapshots[0] ?? null;
}

/**
 * Moves multiple notes to Trash atomically and returns prior snapshots for Undo.
 */
export async function bulkMoveNotesToTrash(ids: string[]): Promise<Note[]> {
  if (ids.length === 0) return [];
  const snapshots: Note[] = [];

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const id of ids) {
      const existing = await db.notes.get(id);
      if (!existing || existing.deleted_at || existing.is_trashed) continue;

      snapshots.push({ ...existing });
      const trashed: Note = {
        ...existing,
        is_trashed: true,
        is_pinned: false,
        trashed_at: timestamp,
        updated_at: timestamp,
      };
      await db.notes.put(trashed);
      await enqueueOutbox('notes', id, 'upsert', { ...trashed });
    }
  });

  return snapshots;
}

/**
 * Restores a single note snapshot (used by Undo actions).
 */
export async function restoreNoteSnapshot(previous: Note): Promise<void> {
  await restoreNoteSnapshots([previous]);
}

/**
 * Restores multiple note snapshots atomically (used by bulk Undo actions).
 */
export async function restoreNoteSnapshots(snapshots: Note[]): Promise<void> {
  if (snapshots.length === 0) return;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const previous of snapshots) {
      const current = await db.notes.get(previous.id);
      if (!current) continue;

      const restored: Note = {
        ...current,
        is_trashed: previous.is_trashed,
        is_pinned: previous.is_pinned,
        is_archived: previous.is_archived,
        trashed_at: previous.trashed_at,
        updated_at: timestamp,
      };
      await db.notes.put(restored);
      await enqueueOutbox('notes', previous.id, 'upsert', { ...restored });
    }
  });
}

/**
 * Restores trashed notes back to their active/archived workspace state.
 */
export async function restoreNotesFromTrash(ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const id of ids) {
      const current = await db.notes.get(id);
      if (!current || current.deleted_at || !current.is_trashed) continue;

      const restored: Note = {
        ...current,
        is_trashed: false,
        trashed_at: null,
        updated_at: timestamp,
      };
      await db.notes.put(restored);
      await enqueueOutbox('notes', id, 'upsert', { ...restored });
    }
  });
}

/**
 * Permanently tombstones notes, child checklist items, and note-label links inside one transaction.
 */
export async function permanentlyDeleteNotes(ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  await db.transaction(
    'rw',
    db.notes,
    db.checklist_items,
    db.note_labels,
    db.sync_outbox,
    async () => {
      const timestamp = nowIso();
      for (const id of ids) {
        const existing = await db.notes.get(id);
        if (!existing || existing.deleted_at) continue;

        const deletedNote: Note = {
          ...existing,
          deleted_at: timestamp,
          updated_at: timestamp,
        };
        await db.notes.put(deletedNote);
        await enqueueOutbox('notes', id, 'delete', { ...deletedNote });

        const items = await db.checklist_items.where('note_id').equals(id).toArray();
        for (const item of items) {
          if (item.deleted_at) continue;
          const deletedItem: ChecklistItem = {
            ...item,
            deleted_at: timestamp,
            updated_at: timestamp,
          };
          await db.checklist_items.put(deletedItem);
          await enqueueOutbox('checklist_items', item.id, 'delete', { ...deletedItem });
        }

        const edges = await db.note_labels.where('note_id').equals(id).toArray();
        for (const edge of edges) {
          if (edge.deleted_at) continue;
          const deletedEdge: NoteLabel = {
            ...edge,
            deleted_at: timestamp,
          };
          await db.note_labels.put(deletedEdge);
          await enqueueOutbox('note_labels', `${edge.note_id}:${edge.label_id}`, 'delete', {
            ...deletedEdge,
          });
        }
      }
    }
  );
}

/**
 * Permanently deletes all notes currently in Trash.
 */
export async function emptyTrash(): Promise<number> {
  const trashed = await listTrashedNotes();
  const ids = trashed.map((n) => n.id);
  await permanentlyDeleteNotes(ids);
  return ids.length;
}

/**
 * Automatically purges trashed notes older than `retentionDays` (default 7 days).
 */
export async function purgeExpiredTrash(
  retentionDays = TRASH_RETENTION_DAYS
): Promise<number> {
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const trashed = await listTrashedNotes();
  const expiredIds = trashed
    .filter((note) => {
      const trashedTime = note.trashed_at ? Date.parse(note.trashed_at) : NaN;
      return !Number.isNaN(trashedTime) && trashedTime < cutoffMs;
    })
    .map((n) => n.id);

  if (expiredIds.length > 0) {
    await permanentlyDeleteNotes(expiredIds);
  }
  return expiredIds.length;
}

/**
 * Bulk updates pinned state across multiple notes.
 */
export async function bulkSetPinNotes(ids: string[], pinned: boolean): Promise<void> {
  if (ids.length === 0) return;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const id of ids) {
      const existing = await db.notes.get(id);
      if (!existing || existing.deleted_at || existing.is_trashed) continue;
      if (existing.is_pinned === pinned && !(pinned && existing.is_archived)) continue;

      const updated: Note = {
        ...existing,
        is_pinned: pinned,
        is_archived: pinned ? false : existing.is_archived,
        updated_at: timestamp,
      };
      await db.notes.put(updated);
      await enqueueOutbox('notes', id, 'upsert', { ...updated });
    }
  });
}

/**
 * Bulk updates archive state across multiple notes and returns prior snapshots for Undo.
 */
export async function bulkSetArchiveNotes(
  ids: string[],
  archived: boolean
): Promise<Note[]> {
  if (ids.length === 0) return [];
  const snapshots: Note[] = [];

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const id of ids) {
      const existing = await db.notes.get(id);
      if (!existing || existing.deleted_at || existing.is_trashed) continue;
      if (existing.is_archived === archived) continue;

      snapshots.push({ ...existing });
      const updated: Note = {
        ...existing,
        is_archived: archived,
        is_pinned: archived ? false : existing.is_pinned,
        updated_at: timestamp,
      };
      await db.notes.put(updated);
      await enqueueOutbox('notes', id, 'upsert', { ...updated });
    }
  });

  return snapshots;
}

/**
 * Bulk updates color and/or background across multiple notes.
 */
export async function bulkUpdateNoteAppearance(
  ids: string[],
  patch: { color?: NoteColorKey; background?: string | null }
): Promise<void> {
  if (ids.length === 0) return;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const id of ids) {
      const existing = await db.notes.get(id);
      if (!existing || existing.deleted_at || existing.is_trashed) continue;

      const nextColor = patch.color !== undefined ? patch.color : existing.color;
      const nextBackground =
        patch.background !== undefined ? patch.background : existing.background;
      if (nextColor === existing.color && nextBackground === existing.background) continue;

      const updated: Note = {
        ...existing,
        color: nextColor,
        background: nextBackground,
        updated_at: timestamp,
      };
      await db.notes.put(updated);
      await enqueueOutbox('notes', id, 'upsert', { ...updated });
    }
  });
}

/**
 * Persists a reordered sequence of note IDs with clean spaced `sort_order` values.
 * Only active (non-trashed, non-archived, non-deleted) notes can be reordered.
 * Pinned notes remain pinned at the top regardless of position.
 */
export async function reorderNotes(ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  await db.transaction('rw', db.notes, db.sync_outbox, async () => {
    const timestamp = nowIso();
    let orderCounter = 0;
    for (const id of ids) {
      const existing = await db.notes.get(id);
      if (!existing || existing.deleted_at || existing.is_trashed || existing.is_archived)
        continue;

      const nextSortOrder = orderCounter * NOTE_SORT_STEP;
      if (existing.sort_order !== nextSortOrder) {
        const updated: Note = {
          ...existing,
          sort_order: nextSortOrder,
          updated_at: timestamp,
        };
        await db.notes.put(updated);
        await enqueueOutbox('notes', id, 'upsert', { ...updated });
      }
      orderCounter++;
    }
  });
}

/**
 * Queries active (non-archived, non-trashed, non-deleted) notes ordered by `sort_order`.
 */
export async function listActiveNotes(): Promise<Note[]> {
  const notes = await db.notes
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return notes.filter((note) => !note.deleted_at && !note.is_trashed && !note.is_archived);
}

/**
 * Queries archived (non-trashed, non-deleted) notes ordered by `sort_order`.
 */
export async function listArchivedNotes(): Promise<Note[]> {
  const notes = await db.notes
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return notes.filter((note) => !note.deleted_at && !note.is_trashed && note.is_archived);
}

/**
 * Queries all searchable (non-trashed, non-deleted) notes including archived notes.
 */
export async function listSearchableNotes(): Promise<Note[]> {
  const notes = await db.notes
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return notes.filter((note) => !note.deleted_at && !note.is_trashed);
}

/**
 * Queries trashed (non-deleted) notes ordered by most recently trashed first.
 */
export async function listTrashedNotes(): Promise<Note[]> {
  const notes = await db.notes
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return notes
    .filter((note) => !note.deleted_at && note.is_trashed)
    .sort((a, b) => {
      const aTime = a.trashed_at ?? a.updated_at;
      const bTime = b.trashed_at ?? b.updated_at;
      return bTime.localeCompare(aTime);
    });
}

/**
 * Fetches a single non-deleted note by ID.
 */
export async function getNoteById(id: string): Promise<Note | undefined> {
  const note = await db.notes.get(id);
  if (!note || note.deleted_at || note.user_id !== LOCAL_USER_ID) return undefined;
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
    if (!existing || existing.deleted_at || existing.is_trashed) return;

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

  await db.transaction(
    'rw',
    db.notes,
    db.checklist_items,
    db.note_labels,
    db.sync_outbox,
    async () => {
      await db.notes.put(copiedNote);
      await enqueueOutbox('notes', copiedNote.id, 'upsert', { ...copiedNote });

      const sourceEdges = (
        await db.note_labels.where('note_id').equals(sourceNoteId).toArray()
      ).filter((e) => !e.deleted_at);
      for (const edge of sourceEdges) {
        const copiedEdge: NoteLabel = {
          note_id: copiedNoteId,
          label_id: edge.label_id,
          user_id: source.user_id,
          created_at: timestamp,
          deleted_at: null,
        };
        await db.note_labels.put(copiedEdge);
        await enqueueOutbox('note_labels', `${copiedNoteId}:${edge.label_id}`, 'upsert', {
          ...copiedEdge,
        });
      }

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
    }
  );

  return copiedNote;
}
