'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  ArchiveRestore,
  Check,
  Mic,
  MoreVertical,
  Palette,
  Pin,
  PinOff,
  Play,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { ChecklistEditor } from '@/components/checklists/ChecklistEditor';
import { LabelChipList } from '@/components/labels/LabelChipList';
import { LabelPickerPopover } from '@/components/labels/LabelPickerPopover';
import { AppearancePicker } from '@/components/notes/AppearancePicker';
import { AttachmentPicker } from '@/components/notes/AttachmentPicker';
import { AutoGrowTextarea } from '@/components/notes/AutoGrowTextarea';
import { VoiceRecorder } from '@/components/notes/VoiceRecorder';
import { LinkifiedText } from '@/components/notes/LinkifiedText';
import { NoteBackgroundLayer } from '@/components/notes/NoteBackgroundLayer';
import { ReminderPicker } from '@/components/notes/ReminderPicker';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconButton } from '@/components/ui/IconButton';
import {
  archiveNoteWithUndo,
  deleteForeverWithToast,
  duplicateNoteWithToast,
  restoreTrashedNotesWithToast,
  togglePinWithFeedback,
  trashNoteWithUndo,
} from '@/features/notes/noteActions';
import { getNoteColorCssVar } from '@/lib/constants/colors';
import {
  addChecklistItem,
  convertChecklistToText,
  convertTextToChecklist,
  deleteChecklistItem,
  deleteCheckedItems,
  listChecklistItems,
  reorderChecklistItems,
  uncheckAllItems,
  updateChecklistItem,
} from '@/lib/db/repositories/checklistRepository';
import {
  attachLabelToNotes,
  createLabel,
  detachLabelFromNotes,
  listLabelsByNoteIds,
} from '@/lib/db/repositories/labelRepository';
import {
  completeReminder,
  createReminder,
  deleteReminder,
  getReminderByNoteId,
  updateReminder,
} from '@/lib/db/repositories/reminderRepository';
import {
  createAttachment,
  deleteAttachment,
  getAttachmentsByNoteId,
  getBlob,
} from '@/lib/db/repositories/attachmentRepository';
import {
  createVoiceRecording,
  deleteVoiceRecording,
  getAudioBlob,
  getVoiceRecordingsByNoteId,
} from '@/lib/db/repositories/voiceRecordingRepository';
import {
  getNoteById,
  updateNoteAppearance,
  updateTextNote,
} from '@/lib/db/repositories/noteRepository';
import { formatEditedTimestamp, formatReminderTime } from '@/lib/utils/dates';
import { extractHashtagCandidates } from '@/lib/utils/hashtags';
import { cn } from '@/lib/utils/cn';
import { useUIStore } from '@/stores/uiStore';

const AUTOSAVE_DEBOUNCE_MS = 300;

/**
 * Full-focus auto-saving Keep modal editor supporting pin, archive, labels, #tags, colors, and checklists.
 */
export function NoteModal() {
  const activeNoteId = useUIStore((s) => s.activeNoteId);
  const closeNoteModal = useUIStore((s) => s.closeNoteModal);

  const note = useLiveQuery(
    async () => {
      if (typeof window === 'undefined' || !activeNoteId) return undefined;
      return getNoteById(activeNoteId);
    },
    [activeNoteId]
  );

  const checklistItems = useLiveQuery(
    async () => {
      if (typeof window === 'undefined' || !activeNoteId) return [];
      return listChecklistItems(activeNoteId);
    },
    [activeNoteId]
  );

  const labelsMap = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !activeNoteId) return {};
    return listLabelsByNoteIds([activeNoteId]);
  }, [activeNoteId]);

  const reminder = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !activeNoteId) return undefined;
    return getReminderByNoteId(activeNoteId);
  }, [activeNoteId]);

  const attachments = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !activeNoteId) return [];
    return getAttachmentsByNoteId(activeNoteId);
  }, [activeNoteId]);

  const voiceRecordings = useLiveQuery(async () => {
    if (typeof window === 'undefined' || !activeNoteId) return [];
    return getVoiceRecordingsByNoteId(activeNoteId);
  }, [activeNoteId]);

  const [audioPlaybackUrl, setAudioPlaybackUrl] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [paletteAnchor, setPaletteAnchor] = useState<HTMLButtonElement | null>(null);
  const [isLabelPickerOpen, setIsLabelPickerOpen] = useState(false);
  const [labelAnchor, setLabelAnchor] = useState<HTMLButtonElement | null>(null);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [isConfirmReminderDeleteOpen, setIsConfirmReminderDeleteOpen] = useState(false);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imagePreviewName, setImagePreviewName] = useState<string | null>(null);

  const loadedNoteKeyRef = useRef<string | null>(null);
  const draftRef = useRef({ id: '', title: '', content: '' });
  const timerRef = useRef<number | null>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!note) return;
    const key = `${note.id}:${note.type}:${note.is_trashed}`;
    if (loadedNoteKeyRef.current !== key) {
      loadedNoteKeyRef.current = key;
      setTitle(note.title);
      setContent(note.content);
      draftRef.current = { id: note.id, title: note.title, content: note.content };
    }
  }, [note]);

  useEffect(() => {
    if (!activeNoteId) {
      loadedNoteKeyRef.current = null;
      setIsMoreOpen(false);
      setIsAppearanceOpen(false);
      setIsLabelPickerOpen(false);
      setIsConfirmDeleteOpen(false);
    }
  }, [activeNoteId]);

  useEffect(() => {
    if (!isMoreOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isMoreOpen]);

  const flushSave = useCallback(async () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!note || note.is_trashed) return;
    const { id, title: draftTitle, content: draftContent } = draftRef.current;
    if (!id) return;
    const patch: { title?: string; content?: string; reminder_at?: string | null } = {
      title: draftTitle,
    };
    if (note.type !== 'checklist') {
      patch.content = draftContent;
    }
    // Sync reminder_at from the reminder record if it changed independently.
    if (reminder && note.reminder_at !== reminder.scheduled_at) {
      patch.reminder_at = reminder.scheduled_at;
    } else if (!reminder && note.reminder_at) {
      patch.reminder_at = null;
    }
    if (note.type === 'checklist') {
      await updateTextNote(id, { title: draftTitle });
    } else {
      await updateTextNote(id, patch);
    }
  }, [note, reminder]);

  const scheduleSave = useCallback(
    (nextTitle: string, nextContent: string, noteType: 'text' | 'checklist') => {
      if (!activeNoteId) return;
      draftRef.current = { id: activeNoteId, title: nextTitle, content: nextContent };
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (noteType === 'checklist') {
          void updateTextNote(activeNoteId, { title: draftRef.current.title });
        } else {
          void updateTextNote(activeNoteId, {
            title: draftRef.current.title,
            content: draftRef.current.content,
          });
        }
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [activeNoteId]
  );

  const handleClose = useCallback(async () => {
    await flushSave();
    setIsMoreOpen(false);
    setIsAppearanceOpen(false);
    setIsLabelPickerOpen(false);
    closeNoteModal();
  }, [flushSave, closeNoteModal]);

  useEffect(() => {
    if (!activeNoteId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isConfirmDeleteOpen) {
          setIsConfirmDeleteOpen(false);
        } else if (isAppearanceOpen) {
          setIsAppearanceOpen(false);
        } else if (isLabelPickerOpen) {
          setIsLabelPickerOpen(false);
        } else if (isMoreOpen) {
          setIsMoreOpen(false);
        } else {
          void handleClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeNoteId,
    isConfirmDeleteOpen,
    isAppearanceOpen,
    isLabelPickerOpen,
    isMoreOpen,
    handleClose,
  ]);

  const noteLabels = useMemo(
    () => (activeNoteId && labelsMap ? labelsMap[activeNoteId] ?? [] : []),
    [activeNoteId, labelsMap]
  );

  const suggestedHashtags = useMemo(() => {
    if (!note || note.is_trashed) return [];
    const items = checklistItems ?? [];
    const combinedText = [title, content, ...items.map((item) => item.text)].join(' ');
    const candidates = extractHashtagCandidates(combinedText);
    const attachedNames = new Set(noteLabels.map((l) => l.name.toLowerCase()));
    return candidates.filter((tag) => !attachedNames.has(tag.toLowerCase()));
  }, [note, title, content, checklistItems, noteLabels]);

  const handleDelete = async () => {
    if (!activeNoteId) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const idToDelete = activeNoteId;
    setIsMoreOpen(false);
    setIsAppearanceOpen(false);
    setIsLabelPickerOpen(false);
    closeNoteModal();
    await trashNoteWithUndo(idToDelete);
  };

  const handleSetReminder = async (scheduledAt: string | null) => {
    if (!note) return;
    await flushSave();

    if (scheduledAt) {
      const existing = reminder;
      if (existing) {
        await updateReminder(existing.id, { scheduled_at: scheduledAt });
      } else {
        await createReminder(note.id, scheduledAt);
      }
    } else if (reminder) {
      await deleteReminder(reminder.id);
    }
  };

  const handleCompleteReminder = async () => {
    if (!reminder) return;
    await completeReminder(reminder.id);
  };

  const handleDeleteReminder = async () => {
    if (!reminder) return;
    setIsConfirmReminderDeleteOpen(false);
    await deleteReminder(reminder.id);
  };

  const handleAttachImage = async (file: File, previewUrl: string) => {
    if (!note) return;
    await flushSave();
    try {
      await createAttachment({ noteId: note.id, file });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    } catch {
      // Error surfaced by createAttachment
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    if (!note) return;
    await deleteAttachment(attachmentId);
  };

  const handleAttachVoice = async (file: File, durationSeconds: number) => {
    if (!note) return;
    await flushSave();
    try {
      await createVoiceRecording({
        noteId: note.id,
        file,
        durationSeconds,
      });
    } catch {
      // Error surfaced by createVoiceRecording
    }
  };

  const handleDeleteVoiceRecording = async (recordingId: string) => {
    if (!note) return;
    await deleteVoiceRecording(recordingId);
  };

  const handlePlayVoiceRecording = async (blobId: string) => {
    const blob = await getAudioBlob(blobId);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setAudioPlaybackUrl(url);
  };

  const handleStopVoicePlayback = () => {
    if (audioPlaybackUrl) {
      URL.revokeObjectURL(audioPlaybackUrl);
    }
    setAudioPlaybackUrl(null);
  };

  const handleOpenImagePreview = (blobId: string, fileName: string) => {
    setImagePreviewName(fileName);
    const img = document.createElement('img');
    img.src = URL.createObjectURL(new Blob([], { type: 'image/jpeg' }));
    // We'll load the blob via getBlob in the effect below
    void getBlob(blobId).then((blob) => {
      if (blob) {
        setImagePreviewUrl(URL.createObjectURL(blob));
      }
    });
  };

  const handleCloseImagePreview = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
    setImagePreviewName(null);
  };

  const handleArchiveToggle = async () => {
    if (!note) return;
    await flushSave();
    const id = note.id;
    const nextArchived = !note.is_archived;
    closeNoteModal();
    await archiveNoteWithUndo(id, nextArchived);
  };

  const handleDuplicate = async () => {
    if (!note) return;
    setIsMoreOpen(false);
    await flushSave();
    await duplicateNoteWithToast(note.id);
  };

  const handleToggleChecklistMode = async () => {
    if (!note) return;
    setIsMoreOpen(false);
    await flushSave();
    if (note.type === 'text') {
      await convertTextToChecklist(note.id);
    } else {
      await convertChecklistToText(note.id);
    }
  };

  const handleAttachHashtag = async (tagName: string) => {
    if (!note) return;
    const { label } = await createLabel(tagName);
    await attachLabelToNotes([note.id], label.id);
  };

  if (!activeNoteId || !note) return null;

  const isChecklist = note.type === 'checklist';
  const items = checklistItems ?? [];
  const hasCheckedItems = items.some((item) => item.is_checked);

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title ? `Edit note ${title}` : 'Edit note'}
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            void handleClose();
          }
        }}
      >
        <div
          style={{ backgroundColor: getNoteColorCssVar(note.color) }}
          className={cn(
            'relative flex max-h-[85dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-xl border transition-colors',
            note.color === 'default'
              ? 'border-keep-border'
              : 'border-transparent dark:border-white/10'
          )}
        >
          <NoteBackgroundLayer background={note.background} />

          <div className="relative z-10 flex-1 overflow-y-auto px-5 pb-3 pt-4">
            {note.is_trashed ? (
              <div className="mb-3 rounded-md bg-black/5 px-3 py-1.5 text-xs text-keep-text-secondary dark:bg-white/10">
                Note is in Trash. Restore it to make edits.
              </div>
            ) : null}

            <div className="mb-3 flex items-start gap-2">
              <input
                type="text"
                value={title}
                readOnly={note.is_trashed}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setTitle(nextTitle);
                  scheduleSave(nextTitle, content, note.type);
                }}
                placeholder="Title"
                aria-label="Note title"
                className="min-w-0 flex-1 bg-transparent text-[20px] font-medium leading-snug text-keep-text placeholder:text-keep-text-secondary focus:outline-none"
              />

              {!note.is_trashed ? (
                <IconButton
                  label={note.is_pinned ? 'Unpin note' : 'Pin note'}
                  size="sm"
                  active={note.is_pinned}
                  onClick={() => void togglePinWithFeedback(note)}
                >
                  {note.is_pinned ? (
                    <PinOff className="h-4 w-4" />
                  ) : (
                    <Pin className="h-4 w-4" />
                  )}
                </IconButton>
              ) : null}
            </div>

            {note.is_trashed ? (
              isChecklist ? (
                <div className="flex flex-col gap-1.5 text-sm text-keep-text">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={cn(
                        'flex items-start gap-2',
                        item.indent_level === 1 && 'pl-6',
                        item.is_checked && 'text-keep-text-secondary line-through'
                      )}
                    >
                      <span>{item.is_checked ? '☑' : '☐'}</span>
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="min-h-[100px] text-[15px] leading-relaxed text-keep-text">
                  <LinkifiedText text={content} />
                </div>
              )
            ) : isChecklist ? (
              <ChecklistEditor
                items={items}
                onAddItem={async (input) => {
                  const created = await addChecklistItem(note.id, input);
                  return created.id;
                }}
                onUpdateItem={async (id, patch) => {
                  await updateChecklistItem(id, patch);
                }}
                onDeleteItem={async (id) => {
                  await deleteChecklistItem(id);
                }}
                onReorderItems={async (orderedIds) => {
                  await reorderChecklistItems(note.id, orderedIds);
                }}
              />
            ) : (
              <AutoGrowTextarea
                value={content}
                onValueChange={(nextContent) => {
                  setContent(nextContent);
                  scheduleSave(title, nextContent, note.type);
                }}
                placeholder="Note"
                aria-label="Note content"
                rows={4}
                className="min-h-[120px] text-[15px] leading-relaxed text-keep-text placeholder:text-keep-text-secondary"
              />
            )}

            <LabelChipList
              labels={noteLabels}
              readOnly={note.is_trashed}
              onNavigate={() => void handleClose()}
              onRemove={(labelId) => void detachLabelFromNotes([note.id], labelId)}
              className="mt-3"
            />

            {!note.is_trashed && (
              <ReminderPicker
                reminderAt={note.reminder_at ?? reminder?.scheduled_at ?? null}
                onSetReminder={handleSetReminder}
                className="mt-3"
              />
            )}

            {reminder && !reminder.is_completed && !note.is_trashed ? (
              <div className="mt-2 flex items-center gap-2">
                <IconButton
                  label="Mark reminder done"
                  size="sm"
                  onClick={handleCompleteReminder}
                >
                  <Check className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton
                  label="Delete reminder"
                  size="sm"
                  onClick={() => setIsConfirmReminderDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
                <span className="text-xs text-keep-text-secondary">
                  Reminder: {formatReminderTime(reminder.scheduled_at)}
                </span>
              </div>
            ) : null}

            {!note.is_trashed && (
              <AttachmentPicker
                noteId={note.id}
                onFileSelect={handleAttachImage}
                className="mt-3"
              />
            )}

            {!note.is_trashed && (
              <VoiceRecorder
                onRecordingComplete={handleAttachVoice}
                className="mt-3"
              />
            )}

            {(attachments ?? []).length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {(attachments ?? []).map((attachment) => (
                  <div
                    key={attachment.id}
                    className="relative flex items-center gap-2 rounded-md border border-keep-border bg-keep-elevated p-2"
                  >
                    <button
                      type="button"
                      onClick={() => void handleOpenImagePreview(attachment.local_blob_id, attachment.file_name)}
                      className="relative group"
                    >
                      <img
                        src=""
                        alt={attachment.file_name}
                        className="h-8 w-8 rounded object-cover group-hover:opacity-70"
                        loading="lazy"
                        style={{ backgroundColor: '#e5e7eb' }}
                        onError={(e) => {
                          void getBlob(attachment.local_blob_id).then((blob) => {
                            if (blob) {
                              (e.target as HTMLImageElement).src = URL.createObjectURL(blob);
                            }
                          });
                        }}
                      />
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 py-0.5 rounded-b-md truncate">
                        {attachment.file_name}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteAttachment(attachment.id);
                      }}
                      className="absolute -top-1 -right-1 rounded-md bg-red-500/90 px-1 py-0.5 text-[10px] text-white hover:bg-red-600"
                      aria-label={`Delete ${attachment.file_name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {(voiceRecordings ?? []).length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {(voiceRecordings ?? []).map((recording) => (
                  <div
                    key={recording.id}
                    className="flex items-center gap-2 rounded-md border border-keep-border bg-keep-elevated p-2"
                  >
                    <Mic className="h-4 w-4 shrink-0 text-keep-text-secondary" />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs truncate text-keep-text block">
                        {recording.file_name}
                      </span>
                      <span className="text-[10px] text-keep-text-muted">
                        {Math.round(recording.duration_seconds)}s
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handlePlayVoiceRecording(recording.local_blob_id)}
                      className="rounded p-1 text-blue-600 hover:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/10 focus-visible:outline-none"
                      aria-label={`Play ${recording.file_name}`}
                    >
                      <Play className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteVoiceRecording(recording.id);
                      }}
                      className="rounded-md bg-transparent px-2 py-1 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {suggestedHashtags.length > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {suggestedHashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => void handleAttachHashtag(tag)}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-keep-border px-2.5 py-0.5 text-[11px] font-medium text-keep-text-secondary transition-colors hover:border-keep-text hover:text-keep-text"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add label #{tag}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2 border-t border-keep-border/50 px-3 py-2">
            {note.is_trashed ? (
              <div className="flex items-center gap-1">
                <IconButton
                  label="Delete forever"
                  size="sm"
                  onClick={() => setIsConfirmDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label="Restore"
                  size="sm"
                  onClick={async () => {
                    const id = note.id;
                    closeNoteModal();
                    await restoreTrashedNotesWithToast([id]);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </IconButton>
              </div>
            ) : (
              <div className="relative flex items-center gap-1" ref={moreMenuRef}>
                <IconButton
                  label="Background options"
                  size="sm"
                  active={isAppearanceOpen}
                  onClick={(e) => {
                    setIsMoreOpen(false);
                    setIsLabelPickerOpen(false);
                    setPaletteAnchor(e.currentTarget);
                    setIsAppearanceOpen((prev) => !prev);
                  }}
                >
                  <Palette className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label="Change labels"
                  size="sm"
                  active={isLabelPickerOpen}
                  onClick={(e) => {
                    setIsMoreOpen(false);
                    setIsAppearanceOpen(false);
                    setLabelAnchor(e.currentTarget);
                    setIsLabelPickerOpen((prev) => !prev);
                  }}
                >
                  <Tag className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label={note.is_archived ? 'Unarchive' : 'Archive'}
                  size="sm"
                  onClick={() => void handleArchiveToggle()}
                >
                  {note.is_archived ? (
                    <ArchiveRestore className="h-4 w-4" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                </IconButton>

                <IconButton label="Delete note" size="sm" onClick={() => void handleDelete()}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label="More options"
                  size="sm"
                  onClick={() => {
                    setIsAppearanceOpen(false);
                    setIsLabelPickerOpen(false);
                    setIsMoreOpen((prev) => !prev);
                  }}
                >
                  <MoreVertical className="h-4 w-4" />
                </IconButton>

                {isMoreOpen ? (
                  <div
                    role="menu"
                    className="absolute bottom-10 left-0 z-50 min-w-[190px] rounded-lg border border-keep-border bg-keep-elevated py-1.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleDuplicate()}
                      className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                    >
                      Make a copy
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleToggleChecklistMode()}
                      className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                    >
                      {isChecklist ? 'Hide checkboxes' : 'Show checkboxes'}
                    </button>

                    {isChecklist && hasCheckedItems ? (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            void uncheckAllItems(note.id);
                          }}
                          className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                        >
                          Uncheck all items
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            void deleteCheckedItems(note.id);
                          }}
                          className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                        >
                          Delete checked items
                        </button>
                      </>
                    ) : null}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleDelete()}
                      className="flex w-full items-center px-4 py-2 text-left text-sm text-keep-text transition-colors hover:bg-keep-hover"
                    >
                      Delete note
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            <div className="flex items-center gap-3">
              <span className="text-xs text-keep-text-secondary">
                {formatEditedTimestamp(note.updated_at)}
              </span>
              <button
                type="button"
                onClick={() => void handleClose()}
                className="rounded px-4 py-1.5 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
              >
                Close
              </button>
            </div>
          </div>

          <AppearancePicker
            isOpen={isAppearanceOpen}
            anchorEl={paletteAnchor}
            selectedColor={note.color}
            selectedBackground={note.background}
            onSelectColor={(color) => void updateNoteAppearance(note.id, { color })}
            onSelectBackground={(background) =>
              void updateNoteAppearance(note.id, { background })
            }
            onClose={() => setIsAppearanceOpen(false)}
          />

          <LabelPickerPopover
            isOpen={isLabelPickerOpen}
            anchorEl={labelAnchor}
            selectedLabelIds={noteLabels.map((l) => l.id)}
            onToggleLabel={async (labelId, nextChecked) => {
              if (nextChecked) {
                await attachLabelToNotes([note.id], labelId);
              } else {
                await detachLabelFromNotes([note.id], labelId);
              }
            }}
            onClose={() => setIsLabelPickerOpen(false)}
          />
        </div>
      </div>

      <ConfirmDialog
        isOpen={isConfirmDeleteOpen}
        title="Delete note forever?"
        description="This note will be permanently deleted and cannot be recovered."
        confirmLabel="Delete forever"
        destructive
        onCancel={() => setIsConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setIsConfirmDeleteOpen(false);
          const id = note.id;
          closeNoteModal();
          await deleteForeverWithToast([id]);
        }}
      />

      <ConfirmDialog
        isOpen={isConfirmReminderDeleteOpen}
        title="Delete reminder?"
        description="The reminder for this note will be removed. The note itself will not be deleted."
        confirmLabel="Delete reminder"
        destructive
        onCancel={() => setIsConfirmReminderDeleteOpen(false)}
        onConfirm={handleDeleteReminder}
      />

      {imagePreviewUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Image preview: ${imagePreviewName}`}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) void handleCloseImagePreview();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <button
            type="button"
            onClick={handleCloseImagePreview}
            className="absolute top-4 right-4 z-10 rounded-full bg-white/20 px-2 py-1 text-white hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={imagePreviewUrl}
            alt={imagePreviewName ?? ''}
            className="max-h-[70dvh] max-w-[80dvw] rounded-lg object-contain"
          />
        </div>
      ) : null}

      {audioPlaybackUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Audio playback"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) void handleStopVoicePlayback();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <button
            type="button"
            onClick={handleStopVoicePlayback}
            className="absolute top-4 right-4 z-10 rounded-full bg-white/20 px-2 py-1 text-white hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-4 w-4" />
          </button>
          <audio
            src={audioPlaybackUrl}
            autoPlay
            controls
            className="w-full max-w-[400px]"
          />
        </div>
      ) : null}
    </>
  );
}
