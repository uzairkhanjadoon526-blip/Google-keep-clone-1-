import {
  duplicateNote,
  moveNoteToTrash,
  restoreNoteSnapshot,
} from '@/lib/db/repositories/noteRepository';
import { useUIStore } from '@/stores/uiStore';

/**
 * Moves a note to Trash and displays an Undo snackbar to restore its exact prior state.
 */
export async function trashNoteWithUndo(noteId: string): Promise<void> {
  const previous = await moveNoteToTrash(noteId);
  if (!previous) return;

  useUIStore.getState().showToast({
    message: 'Note trashed',
    actionLabel: 'Undo',
    onAction: async () => {
      await restoreNoteSnapshot(previous);
    },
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
