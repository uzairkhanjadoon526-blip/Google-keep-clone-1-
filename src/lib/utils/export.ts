import type { Attachment, VoiceRecording } from '@/types/domain';

/**
 * Exports all notes, checklist items, labels, reminders, note-label edges,
 * attachments, and voice recordings to a JSON blob for backup.
 */
export async function exportNotes(): Promise<string> {
  const {
    listActiveNotes,
    listArchivedNotes,
    listTrashedNotes,
  } = await import('@/lib/db/repositories/noteRepository');
  const { listChecklistItemsByNoteIds } = await import(
    '@/lib/db/repositories/checklistRepository'
  );
  const { listLabels } = await import('@/lib/db/repositories/labelRepository');
  const { listReminders } = await import(
    '@/lib/db/repositories/reminderRepository'
  );
  const {
    getAttachmentsByNoteId,
  } = await import('@/lib/db/repositories/attachmentRepository');
  const {
    getVoiceRecordingsByNoteId,
  } = await import('@/lib/db/repositories/voiceRecordingRepository');
  const { db } = await import('@/lib/db/dexie');

  const notes = [
    ...(await listActiveNotes()),
    ...(await listArchivedNotes()),
    ...(await listTrashedNotes()),
  ];
  const noteIds = notes.map((n) => n.id);

  const [checklistMap, allLabels, reminders] = await Promise.all([
    listChecklistItemsByNoteIds(noteIds),
    listLabels(),
    listReminders(),
  ]);

  const attachmentsByNote: Record<string, Attachment[]> = {};
  const voiceRecordingsByNote: Record<string, VoiceRecording[]> = {};
  for (const noteId of noteIds) {
    attachmentsByNote[noteId] = await getAttachmentsByNoteId(noteId);
    voiceRecordingsByNote[noteId] = await getVoiceRecordingsByNoteId(noteId);
  }

  // Collect note-label edges from the DB
  const noteLabelEdges = await db.note_labels.toArray();

  const exportData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    notes,
    checklistItems: Object.values(checklistMap).flat(),
    labels: allLabels,
    noteLabels: noteLabelEdges.filter((e) =>
      noteIds.includes(e.note_id)
    ),
    reminders,
    attachments: Object.values(attachmentsByNote).flat(),
    voiceRecordings: Object.values(voiceRecordingsByNote).flat(),
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * Imports notes from a JSON backup file.
 * Returns the number of notes imported.
 */
export async function importNotes(jsonString: string): Promise<number> {
  const {
    createTextNote,
  } = await import('@/lib/db/repositories/noteRepository');
  const {
    createChecklistNote,
  } = await import('@/lib/db/repositories/checklistRepository');
  const { createLabel } = await import(
    '@/lib/db/repositories/labelRepository'
  );
  const {
    createReminder,
  } = await import('@/lib/db/repositories/reminderRepository');
  const { attachLabelToNotes } = await import(
    '@/lib/db/repositories/labelRepository'
  );
  const { db } = await import('@/lib/db/dexie');

  const data = JSON.parse(jsonString);

  if (!data.version || data.version !== 1) {
    throw new Error('Invalid backup format.');
  }

  const importedNotes: Array<{ id: string; newId: string }> = [];

  // Import labels first (notes may reference them)
  const labelMap: Record<string, string> = {};
  for (const label of data.labels ?? []) {
    const { label: created } = await createLabel(label.name);
    labelMap[label.id] = created.id;
  }

  // Import notes
  for (const note of data.notes ?? []) {
    const isChecklist = note.type === 'checklist';
    const items = data.checklistItems?.filter(
      (i: { note_id: string }) => i.note_id === note.id
    ) ?? [];

    let newNoteId: string;
    if (isChecklist) {
      const created = await createChecklistNote({
        title: note.title,
        color: note.color,
        background: note.background,
        is_pinned: note.is_pinned,
        reminder_at: note.reminder_at,
        items: items.map((i: { text: string; is_checked: boolean; indent_level: 0 | 1 }) => ({
          text: i.text,
          is_checked: i.is_checked,
          indent_level: i.indent_level,
        })),
      });
      newNoteId = created.id;
    } else {
      const created = await createTextNote({
        title: note.title,
        content: note.content,
        color: note.color,
        background: note.background,
        is_pinned: note.is_pinned,
        reminder_at: note.reminder_at,
      });
      newNoteId = created.id;
    }

    importedNotes.push({ id: note.id, newId: newNoteId });

    // Attach label edges
    const noteLabels = data.noteLabels?.filter(
      (nl: { note_id: string; label_id: string }) => nl.note_id === note.id
    ) ?? [];
    for (const nl of noteLabels) {
      const labelId = labelMap[nl.label_id];
      if (labelId) {
        await attachLabelToNotes([newNoteId], labelId);
      }
    }

    // Import attachments (re-create records pointing to same blobs)
    const noteAttachments = data.attachments?.filter(
      (a: { note_id: string }) => a.note_id === note.id
    ) ?? [];
    for (const att of noteAttachments) {
      await db.attachments.put({
        ...att,
        id: crypto.randomUUID(),
        note_id: newNoteId,
      });
    }

    // Import voice recordings (re-create records pointing to same blobs)
    const noteRecordings = data.voiceRecordings?.filter(
      (r: { note_id: string }) => r.note_id === note.id
    ) ?? [];
    for (const rec of noteRecordings) {
      await db.voice_recordings.put({
        ...rec,
        id: crypto.randomUUID(),
        note_id: newNoteId,
      });
    }

    // Import reminders
    const noteReminders = data.reminders?.filter(
      (r: { note_id: string; scheduled_at: string }) => r.note_id === note.id
    ) ?? [];
    for (const rem of noteReminders) {
      await createReminder(newNoteId, rem.scheduled_at);
    }
  }

  return importedNotes.length;
}
