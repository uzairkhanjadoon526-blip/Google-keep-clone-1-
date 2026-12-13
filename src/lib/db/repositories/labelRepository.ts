import { createId, db, LOCAL_USER_ID, nowIso } from '@/lib/db/dexie';
import { enqueueOutbox } from '@/lib/db/outbox';
import type { Label, Note, NoteLabel } from '@/types/domain';

function noteLabelOutboxId(noteId: string, labelId: string): string {
  return `${noteId}:${labelId}`;
}

/**
 * Lists all active (non-deleted) labels sorted alphabetically.
 */
export async function listLabels(): Promise<Label[]> {
  const labels = await db.labels
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  return labels
    .filter((label) => !label.deleted_at)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/**
 * Fetches a single active label by ID.
 */
export async function getLabelById(id: string): Promise<Label | undefined> {
  const label = await db.labels.get(id);
  if (!label || label.deleted_at || label.user_id !== LOCAL_USER_ID) return undefined;
  return label;
}

/**
 * Creates a label or returns the existing active label if a case-insensitive match exists.
 */
export async function createLabel(rawName: string): Promise<{ label: Label; created: boolean }> {
  const name = rawName.trim();
  if (!name) {
    throw new Error('Label name cannot be empty.');
  }

  const existing = (await db.labels.toArray()).find(
    (l) => !l.deleted_at && l.name.toLowerCase() === name.toLowerCase()
  );
  if (existing) {
    return { label: existing, created: false };
  }

  const timestamp = nowIso();
  const label: Label = {
    id: createId(),
    user_id: LOCAL_USER_ID,
    name,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  await db.transaction('rw', db.labels, db.sync_outbox, async () => {
    await db.labels.put(label);
    await enqueueOutbox('labels', label.id, 'upsert', { ...label });
  });

  return { label, created: true };
}

/**
 * Renames an existing label while enforcing case-insensitive uniqueness among active labels.
 */
export async function renameLabel(
  id: string,
  rawName: string
): Promise<{ ok: boolean; error?: string }> {
  const name = rawName.trim();
  if (!name) {
    return { ok: false, error: 'Label name cannot be empty.' };
  }

  const all = await db.labels
    .where('user_id')
    .equals(LOCAL_USER_ID)
    .toArray();
  const duplicate = all.find(
    (l) => !l.deleted_at && l.id !== id && l.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: `Label "${duplicate.name}" already exists.` };
  }

  await db.transaction('rw', db.labels, db.sync_outbox, async () => {
    const existing = await db.labels.get(id);
    if (!existing || existing.deleted_at || existing.user_id !== LOCAL_USER_ID || existing.name === name)
      return;

    const updated: Label = {
      ...existing,
      name,
      updated_at: nowIso(),
    };
    await db.labels.put(updated);
    await enqueueOutbox('labels', id, 'upsert', { ...updated });
  });

  return { ok: true };
}

/**
 * Soft-deletes a label and removes all of its note-label associations atomically.
 */
export async function deleteLabel(id: string): Promise<void> {
  await db.transaction('rw', db.labels, db.note_labels, db.sync_outbox, async () => {
    const existing = await db.labels.get(id);
    if (!existing || existing.deleted_at || existing.user_id !== LOCAL_USER_ID) return;

    const timestamp = nowIso();
    const deletedLabel: Label = {
      ...existing,
      deleted_at: timestamp,
      updated_at: timestamp,
    };
    await db.labels.put(deletedLabel);
    await enqueueOutbox('labels', id, 'delete', { ...deletedLabel });

    const edges = await db.note_labels
      .where('label_id')
      .equals(id)
      .filter((edge) => edge.user_id === LOCAL_USER_ID)
      .toArray();
    for (const edge of edges) {
      if (edge.deleted_at) continue;
      const deletedEdge: NoteLabel = {
        ...edge,
        deleted_at: timestamp,
      };
      await db.note_labels.put(deletedEdge);
      await enqueueOutbox(
        'note_labels',
        noteLabelOutboxId(edge.note_id, edge.label_id),
        'delete',
        { ...deletedEdge }
      );
    }
  });
}

/**
 * Attaches a label to one or more notes (restoring tombstoned edges if previously detached).
 */
export async function attachLabelToNotes(
  noteIds: string[],
  labelId: string
): Promise<void> {
  if (noteIds.length === 0) return;

  await db.transaction('rw', db.notes, db.note_labels, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const noteId of noteIds) {
      const note = await db.notes.get(noteId);
      if (!note || note.deleted_at || note.is_trashed) continue;

      const existing = await db.note_labels.get([noteId, labelId]);
      if (existing && !existing.deleted_at) continue;

      const edge: NoteLabel = {
        note_id: noteId,
        label_id: labelId,
        user_id: note.user_id,
        created_at: existing?.created_at ?? timestamp,
        deleted_at: null,
      };
      await db.note_labels.put(edge);
      await enqueueOutbox(
        'note_labels',
        noteLabelOutboxId(noteId, labelId),
        'upsert',
        { ...edge }
      );

      const touched: Note = { ...note, updated_at: timestamp };
      await db.notes.put(touched);
      await enqueueOutbox('notes', noteId, 'upsert', { ...touched });
    }
  });
}

/**
 * Detaches a label from one or more notes via soft tombstone.
 */
export async function detachLabelFromNotes(
  noteIds: string[],
  labelId: string
): Promise<void> {
  if (noteIds.length === 0) return;

  await db.transaction('rw', db.notes, db.note_labels, db.sync_outbox, async () => {
    const timestamp = nowIso();
    for (const noteId of noteIds) {
      const existing = await db.note_labels.get([noteId, labelId]);
      if (!existing || existing.deleted_at) continue;

      const deletedEdge: NoteLabel = {
        ...existing,
        deleted_at: timestamp,
      };
      await db.note_labels.put(deletedEdge);
      await enqueueOutbox(
        'note_labels',
        noteLabelOutboxId(noteId, labelId),
        'delete',
        { ...deletedEdge }
      );

      const note = await db.notes.get(noteId);
      if (note && !note.deleted_at) {
        const touched: Note = { ...note, updated_at: timestamp };
        await db.notes.put(touched);
        await enqueueOutbox('notes', noteId, 'upsert', { ...touched });
      }
    }
  });
}

/**
 * Batch-fetches active labels grouped by `note_id` for cards and modals.
 */
export async function listLabelsByNoteIds(
  noteIds: string[]
): Promise<Record<string, Label[]>> {
  if (noteIds.length === 0) return {};

  const [edges, labels] = await Promise.all([
    db.note_labels
      .where('note_id')
      .anyOf(noteIds)
      .filter((edge) => edge.user_id === LOCAL_USER_ID)
      .toArray(),
    listLabels(),
  ]);

  const labelById = new Map(labels.map((l) => [l.id, l]));
  const grouped: Record<string, Label[]> = {};

  for (const edge of edges) {
    if (edge.deleted_at) continue;
    const label = labelById.get(edge.label_id);
    if (!label) continue;
    if (!grouped[edge.note_id]) {
      grouped[edge.note_id] = [];
    }
    grouped[edge.note_id].push(label);
  }

  for (const id of Object.keys(grouped)) {
    grouped[id].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    );
  }

  return grouped;
}

/**
 * Lists non-trashed, non-deleted notes attached to a given label ordered by `sort_order`.
 */
export async function listNotesForLabel(labelId: string): Promise<Note[]> {
  const edges = await db.note_labels.where('label_id').equals(labelId).toArray();
  const noteIds = edges.filter((e) => !e.deleted_at).map((e) => e.note_id);
  if (noteIds.length === 0) return [];

  const notes = await db.notes.bulkGet(noteIds);
  return notes
    .filter(
      (note): note is Note =>
        Boolean(
          note &&
          !note.deleted_at &&
          !note.is_trashed &&
          note.user_id === LOCAL_USER_ID
        )
    )
    .sort((a, b) => a.sort_order - b.sort_order);
}
