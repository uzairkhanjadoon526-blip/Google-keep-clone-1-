import {
  bulkMoveNotesToTrash,
  bulkSetArchiveNotes,
  bulkSetPinNotes,
  bulkUpdateNoteAppearance,
  duplicateNote,
  permanentlyDeleteNotes,
  restoreNoteSnapshots,
  restoreNotesFromTrash,
  setNoteArchived,
  togglePinNote,
} from '@/lib/db/repositories/noteRepository';
import type { NoteColorKey } from '@/lib/constants/colors';
import { useUIStore } from '@/stores/uiStore';
import type { Note } from '@/types/domain';

function showUndoSnapshotsToast(message: string, snapshots: Note[]): void {
  if (snapshots.length === 0) return;

  useUIStore.getState().showToast({
    message,
    actionLabel: 'Undo',
    onAction: async () => {
      await restoreNoteSnapshots(snapshots);
    },
  });
}

/**
 * Moves a single note to Trash and displays an Undo snackbar.
 */
export async function trashNoteWithUndo(noteId: string): Promise<void> {
  await bulkTrashNotesWithUndo([noteId]);
}

/**
 * Moves multiple notes to Trash and displays a bulk Undo snackbar.
 */
export async function bulkTrashNotesWithUndo(noteIds: string[]): Promise<void> {
  const snapshots = await bulkMoveNotesToTrash(noteIds);
  if (snapshots.length === 0) return;
  showUndoSnapshotsToast(
    snapshots.length === 1 ? 'Note trashed' : `${snapshots.length} notes trashed`,
    snapshots
  );
}

/**
 * Archives or unarchives a single note with Undo support.
 */
export async function archiveNoteWithUndo(
  noteId: string,
  archived: boolean
): Promise<void> {
  const previous = await setNoteArchived(noteId, archived);
  if (!previous) return;
  showUndoSnapshotsToast(archived ? 'Note archived' : 'Note unarchived', [previous]);
}

/**
 * Archives or unarchives multiple notes with bulk Undo support.
 */
export async function bulkArchiveNotesWithUndo(
  noteIds: string[],
  archived: boolean
): Promise<void> {
  const snapshots = await bulkSetArchiveNotes(noteIds, archived);
  if (snapshots.length === 0) return;
  const label =
    snapshots.length === 1
      ? archived
        ? 'Note archived'
        : 'Note unarchived'
      : archived
        ? `${snapshots.length} notes archived`
        : `${snapshots.length} notes unarchived`;
  showUndoSnapshotsToast(label, snapshots);
}

/**
 * Toggles a note's pinned state and notifies if an archived note was unarchived by pinning.
 */
export async function togglePinWithFeedback(note: Note): Promise<void> {
  const wasArchived = note.is_archived;
  const updated = await togglePinNote(note.id);
  if (!updated) return;
  if (wasArchived && updated.is_pinned) {
    useUIStore.getState().showToast({ message: 'Note unarchived and pinned' });
  }
}

/**
 * Pins or unpins multiple selected notes.
 */
export async function bulkPinNotes(noteIds: string[], pinned: boolean): Promise<void> {
  await bulkSetPinNotes(noteIds, pinned);
}

/**
 * Applies color or background changes across multiple selected notes.
 */
export async function bulkAppearanceNotes(
  noteIds: string[],
  patch: { color?: NoteColorKey; background?: string | null }
): Promise<void> {
  await bulkUpdateNoteAppearance(noteIds, patch);
}

/**
 * Restores trashed notes from Trash and displays confirmation toast.
 */
export async function restoreTrashedNotesWithToast(noteIds: string[]): Promise<void> {
  await restoreNotesFromTrash(noteIds);
  useUIStore.getState().showToast({
    message: noteIds.length === 1 ? 'Note restored' : `${noteIds.length} notes restored`,
  });
}

/**
 * Permanently deletes notes and displays confirmation toast.
 */
export async function deleteForeverWithToast(noteIds: string[]): Promise<void> {
  await permanentlyDeleteNotes(noteIds);
  useUIStore.getState().showToast({
    message:
      noteIds.length === 1
        ? 'Note deleted forever'
        : `${noteIds.length} notes deleted forever`,
  });
}

/**
 * Duplicates a note (text or checklist) and notifies the user with a snackbar.
 */
export async function duplicateNoteWithToast(noteId: string): Promise<void> {
  const copied = await duplicateNote(noteId);
  if (!copied) return;

  useUIStore.getState().showToast({
    message: 'Note copied',
  });
}
