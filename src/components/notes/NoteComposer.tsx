'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckSquare, FileText, Mic, Palette, Pin, PinOff, Plus, Tag, X } from 'lucide-react';
import { ChecklistEditor } from '@/components/checklists/ChecklistEditor';
import type { EditableChecklistItem } from '@/components/checklists/ChecklistRow';
import { LabelChipList } from '@/components/labels/LabelChipList';
import { LabelPickerPopover } from '@/components/labels/LabelPickerPopover';
import { AppearancePicker } from '@/components/notes/AppearancePicker';
import { AutoGrowTextarea } from '@/components/notes/AutoGrowTextarea';
import { AttachmentPicker } from '@/components/notes/AttachmentPicker';
import { NoteBackgroundLayer } from '@/components/notes/NoteBackgroundLayer';
import { ReminderPicker } from '@/components/notes/ReminderPicker';
import { VoiceRecorder } from '@/components/notes/VoiceRecorder';
import { IconButton } from '@/components/ui/IconButton';
import { getNoteColorCssVar, type NoteColorKey } from '@/lib/constants/colors';
import { createId } from '@/lib/db/dexie';
import { createChecklistNote } from '@/lib/db/repositories/checklistRepository';
import { createLabel, listLabels } from '@/lib/db/repositories/labelRepository';
import { createAttachment } from '@/lib/db/repositories/attachmentRepository';
import { createVoiceRecording } from '@/lib/db/repositories/voiceRecordingRepository';
import { createReminder } from '@/lib/db/repositories/reminderRepository';
import { createTextNote } from '@/lib/db/repositories/noteRepository';
import { cn } from '@/lib/utils/cn';
import { extractHashtagCandidates } from '@/lib/utils/hashtags';
import type { NoteType } from '@/types/domain';

interface NoteComposerProps {
  requestedMode?: 'note' | 'list' | null;
  defaultLabelIds?: string[];
  onExpandHandled?: () => void;
}

/**
 * Google Keep inline "Take a note..." bar supporting text, checklists, labels, #tags, colors, and pin.
 */
export function NoteComposer({
  requestedMode = null,
  defaultLabelIds = [],
  onExpandHandled,
}: NoteComposerProps) {
  const defaultLabelsKey = defaultLabelIds.join(',');

  const [isExpanded, setIsExpanded] = useState(false);
  const [mode, setMode] = useState<NoteType>('text');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [items, setItems] = useState<EditableChecklistItem[]>([]);
  const [color, setColor] = useState<NoteColorKey>('default');
  const [background, setBackground] = useState<string | null>(null);
  const [reminderAt, setReminderAt] = useState<string | null>(null);
  const [isPinned, setIsPinned] = useState(false);
  const [labelIds, setLabelIds] = useState<string[]>(defaultLabelIds);
  const [pendingAttachments, setPendingAttachments] = useState<{
    file: File;
    previewUrl: string;
  }[]>([]);
  const [pendingVoiceRecording, setPendingVoiceRecording] = useState<{
    file: File;
    durationSeconds: number;
  } | null>(null);

  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [paletteAnchor, setPaletteAnchor] = useState<HTMLButtonElement | null>(null);
  const [isLabelPickerOpen, setIsLabelPickerOpen] = useState(false);
  const [labelAnchor, setLabelAnchor] = useState<HTMLButtonElement | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentInputRef = useRef<HTMLTextAreaElement>(null);

  const allLabels = useLiveQuery(async () => {
    if (typeof window === 'undefined') return [];
    return listLabels();
  }, []);

  useEffect(() => {
    if (!isExpanded) {
      setLabelIds(defaultLabelsKey ? defaultLabelsKey.split(',') : []);
    }
  }, [defaultLabelsKey, isExpanded]);

  const selectedLabels = useMemo(() => {
    const map = new Map((allLabels ?? []).map((l) => [l.id, l]));
    return labelIds
      .map((id) => map.get(id))
      .filter((l): l is NonNullable<typeof l> => Boolean(l));
  }, [allLabels, labelIds]);

  const suggestedHashtags = useMemo(() => {
    const combinedText = [
      title,
      content,
      ...items.map((item) => item.text),
    ].join(' ');
    const candidates = extractHashtagCandidates(combinedText);
    const attachedNames = new Set(selectedLabels.map((l) => l.name.toLowerCase()));
    return candidates.filter((tag) => !attachedNames.has(tag.toLowerCase()));
  }, [title, content, items, selectedLabels]);

  const draftRef = useRef({
    mode: 'text' as NoteType,
    title: '',
    content: '',
    items: [] as EditableChecklistItem[],
    color: 'default' as NoteColorKey,
    background: null as string | null,
    reminderAt: null as string | null,
    isPinned: false,
    labelIds: defaultLabelIds,
    pendingAttachments: [] as { file: File; previewUrl: string }[],
    pendingVoiceRecording: null as { file: File; durationSeconds: number } | null,
  });

  useEffect(() => {
    draftRef.current = {
      mode,
      title,
      content,
      items,
      color,
      background,
      reminderAt,
      isPinned,
      labelIds,
      pendingAttachments,
      pendingVoiceRecording,
    };
  }, [
    mode,
    title,
    content,
    items,
    color,
    background,
    reminderAt,
    isPinned,
    labelIds,
    pendingAttachments,
    pendingVoiceRecording,
  ]);

  const commitAndCollapse = useCallback(async () => {
    const snapshot = draftRef.current;
    const trimmedTitle = snapshot.title.trim();

    setIsExpanded(false);
    setIsAppearanceOpen(false);
    setIsLabelPickerOpen(false);
    setMode('text');
    setTitle('');
    setContent('');
    setItems([]);
    setColor('default');
    setBackground(null);
    setReminderAt(null);
    setIsPinned(false);
    setLabelIds(defaultLabelsKey ? defaultLabelsKey.split(',') : []);
    setPendingAttachments([]);
    setPendingVoiceRecording(null);

    if (isSaving) return;

    if (snapshot.mode === 'checklist') {
      const nonEmptyItems = snapshot.items.filter((item) => item.text.trim().length > 0);
      if (trimmedTitle.length === 0 && nonEmptyItems.length === 0) return;

      setIsSaving(true);
      try {
        const note = await createChecklistNote({
          title: trimmedTitle,
          color: snapshot.color,
          background: snapshot.background,
          is_pinned: snapshot.isPinned,
          labelIds: snapshot.labelIds,
          items: nonEmptyItems.map((item) => ({
            text: item.text,
            is_checked: item.is_checked,
            indent_level: item.indent_level,
          })),
          reminder_at: snapshot.reminderAt ?? null,
        });
        if (snapshot.reminderAt) {
          await createReminder(note.id, snapshot.reminderAt);
        }
        for (const pending of snapshot.pendingAttachments) {
          await createAttachment({ noteId: note.id, file: pending.file });
        }
        if (snapshot.pendingVoiceRecording) {
          await createVoiceRecording({
            noteId: note.id,
            file: snapshot.pendingVoiceRecording.file,
            durationSeconds: snapshot.pendingVoiceRecording.durationSeconds,
          });
        }
      } finally {
        setIsSaving(false);
      }
      return;
    }

    const rawContent = snapshot.content;
    if (trimmedTitle.length === 0 && rawContent.trim().length === 0) return;

    setIsSaving(true);
    try {
      const note = await createTextNote({
        title: trimmedTitle,
        content: rawContent.trimEnd(),
        color: snapshot.color,
        background: snapshot.background,
        is_pinned: snapshot.isPinned,
        labelIds: snapshot.labelIds,
        reminder_at: snapshot.reminderAt ?? null,
      });
      if (snapshot.reminderAt) {
        await createReminder(note.id, snapshot.reminderAt);
      }
      for (const pending of snapshot.pendingAttachments) {
        await createAttachment({ noteId: note.id, file: pending.file });
      }
      if (snapshot.pendingVoiceRecording) {
        await createVoiceRecording({
          noteId: note.id,
          file: snapshot.pendingVoiceRecording.file,
          durationSeconds: snapshot.pendingVoiceRecording.durationSeconds,
        });
      }
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, defaultLabelsKey]);

  useEffect(() => {
    if (!requestedMode) return;
    setIsExpanded(true);
    setMode(requestedMode === 'list' ? 'checklist' : 'text');
    const frame = window.requestAnimationFrame(() => {
      if (requestedMode === 'list') {
        titleInputRef.current?.focus();
      } else {
        contentInputRef.current?.focus();
      }
    });
    onExpandHandled?.();
    return () => window.cancelAnimationFrame(frame);
  }, [requestedMode, onExpandHandled]);

  useEffect(() => {
    if (!isExpanded) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('[data-keep-popover="true"]')) return;
      if (containerRef.current && !containerRef.current.contains(target)) {
        void commitAndCollapse();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isAppearanceOpen) {
          setIsAppearanceOpen(false);
        } else if (isLabelPickerOpen) {
          setIsLabelPickerOpen(false);
        } else {
          void commitAndCollapse();
        }
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded, isAppearanceOpen, isLabelPickerOpen, commitAndCollapse]);

  const handleExpand = (nextMode: NoteType) => {
    setMode(nextMode);
    setIsExpanded(true);
    window.requestAnimationFrame(() => {
      if (nextMode === 'checklist') {
        titleInputRef.current?.focus();
      } else {
        contentInputRef.current?.focus();
      }
    });
  };

  const handleToggleMode = () => {
    if (mode === 'text') {
      const converted: EditableChecklistItem[] = content
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*(?:[-*]\s+|\[\s?\]\s+)/, '').trimEnd())
        .filter((line) => line.trim().length > 0)
        .map((text) => ({
          id: createId(),
          text,
          is_checked: false,
          indent_level: 0,
        }));
      setItems(converted);
      setContent('');
      setMode('checklist');
    } else {
      const unchecked = items.filter((i) => !i.is_checked);
      const checked = items.filter((i) => i.is_checked);
      setContent(
        [...unchecked, ...checked]
          .map((i) => (i.indent_level === 1 ? `  ${i.text}` : i.text))
          .join('\n')
      );
      setItems([]);
      setMode('text');
    }
  };

  const handleAddDraftItem = (input: {
    text: string;
    indent_level?: 0 | 1;
    afterItemId?: string;
  }): string => {
    const newItem: EditableChecklistItem = {
      id: createId(),
      text: input.text,
      is_checked: false,
      indent_level: input.indent_level ?? 0,
    };

    setItems((prev) => {
      if (!input.afterItemId) return [...prev, newItem];
      const idx = prev.findIndex((i) => i.id === input.afterItemId);
      if (idx === -1) return [...prev, newItem];
      const next = [...prev];
      next.splice(idx + 1, 0, newItem);
      return next;
    });

    return newItem.id;
  };

  const handleUpdateDraftItem = (
    id: string,
    patch: Partial<Pick<EditableChecklistItem, 'text' | 'is_checked' | 'indent_level'>>
  ) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleDeleteDraftItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleReorderDraftItems = (orderedIds: string[]) => {
    setItems((prev) => {
      const byId = new Map(prev.map((item) => [item.id, item]));
      return orderedIds
        .map((id) => byId.get(id))
        .filter((item): item is EditableChecklistItem => Boolean(item));
    });
  };

  const handleAttachHashtag = async (tagName: string) => {
    const { label } = await createLabel(tagName);
    setLabelIds((prev) => (prev.includes(label.id) ? prev : [...prev, label.id]));
  };

  return (
    <div ref={containerRef} className="mx-auto mb-8 w-full max-w-[600px]">
      {!isExpanded ? (
        <div className="flex h-12 w-full items-center justify-between rounded-lg border border-keep-border bg-keep-elevated pl-4 pr-2">
          <button
            type="button"
            onClick={() => handleExpand('text')}
            className="h-full flex-1 text-left text-[15px] font-medium text-keep-text-secondary focus-visible:outline-none"
          >
            Take a note...
          </button>

          <IconButton
            label="New list"
            size="md"
            onClick={() => handleExpand('checklist')}
          >
            <CheckSquare className="h-5 w-5" />
          </IconButton>
        </div>
      ) : (
        <div
          style={{ backgroundColor: getNoteColorCssVar(color) }}
          className={cn(
            'relative overflow-hidden rounded-lg border px-4 pb-2 pt-3 transition-colors',
            color === 'default'
              ? 'border-keep-border'
              : 'border-transparent dark:border-white/10'
          )}
        >
          <NoteBackgroundLayer background={background} />

          <div className="relative z-10">
            <div className="mb-2.5 flex items-start gap-2">
              <input
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
                aria-label="Note title"
                className="min-w-0 flex-1 bg-transparent pt-1 text-base font-medium text-keep-text placeholder:text-keep-text-secondary focus:outline-none"
              />

              <IconButton
                label={isPinned ? 'Unpin note' : 'Pin note'}
                size="sm"
                active={isPinned}
                onClick={() => setIsPinned((prev) => !prev)}
              >
                {isPinned ? (
                  <PinOff className="h-4 w-4" />
                ) : (
                  <Pin className="h-4 w-4" />
                )}
              </IconButton>
            </div>

            {mode === 'checklist' ? (
              <ChecklistEditor
                items={items}
                onAddItem={handleAddDraftItem}
                onUpdateItem={handleUpdateDraftItem}
                onDeleteItem={handleDeleteDraftItem}
                onReorderItems={handleReorderDraftItems}
              />
            ) : (
              <AutoGrowTextarea
                ref={contentInputRef}
                value={content}
                onValueChange={setContent}
                placeholder="Take a note..."
                aria-label="Note content"
                rows={2}
                className="text-sm leading-relaxed text-keep-text placeholder:text-keep-text-secondary"
              />
            )}

            <LabelChipList
              labels={selectedLabels}
              onRemove={(id) => setLabelIds((prev) => prev.filter((item) => item !== id))}
              className="mt-3"
            />

            <AttachmentPicker
              onFileSelect={(file, previewUrl) => {
                setPendingAttachments((prev) => [
                  ...prev,
                  { file, previewUrl },
                ]);
              }}
              className="mt-3"
            />

            <VoiceRecorder
              onRecordingComplete={(file, durationSeconds) => {
                setPendingVoiceRecording({
                  file,
                  durationSeconds,
                });
              }}
              className="mt-3"
            />

            {pendingAttachments.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {pendingAttachments.map((attachment, index) => (
                  <div
                    key={attachment.file.name + index}
                    className="flex items-center gap-2 rounded-md border border-keep-border bg-keep-elevated p-2"
                  >
                    <img
                      src={attachment.previewUrl}
                      alt={attachment.file.name}
                      className="h-8 w-8 rounded object-cover"
                    />
                    <span className="text-xs truncate text-keep-text">
                      {attachment.file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(attachment.previewUrl);
                        setPendingAttachments((prev) =>
                          prev.filter((_, i) => i !== index)
                        );
                      }}
                      className="rounded-md bg-transparent px-2 py-1 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {pendingVoiceRecording ? (
              <div className="mt-2 flex items-center gap-2 rounded-md border border-keep-border bg-keep-elevated p-2">
                <Mic className="h-4 w-4 shrink-0 text-keep-text-secondary" />
                <span className="text-xs text-keep-text truncate">
                  {pendingVoiceRecording.file.name}
                </span>
                <span className="text-xs text-keep-text-muted ml-1">
                  ({Math.round(pendingVoiceRecording.durationSeconds)}s)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPendingVoiceRecording(null);
                  }}
                  className="rounded-md bg-transparent px-2 py-1 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            <ReminderPicker
              reminderAt={reminderAt}
              onSetReminder={setReminderAt}
              className="mt-3"
            />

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

            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <IconButton
                  label="Background options"
                  size="sm"
                  active={isAppearanceOpen}
                  onClick={(e) => {
                    setIsLabelPickerOpen(false);
                    setPaletteAnchor(e.currentTarget);
                    setIsAppearanceOpen((prev) => !prev);
                  }}
                >
                  <Palette className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label="Add label"
                  size="sm"
                  active={isLabelPickerOpen}
                  onClick={(e) => {
                    setIsAppearanceOpen(false);
                    setLabelAnchor(e.currentTarget);
                    setIsLabelPickerOpen((prev) => !prev);
                  }}
                >
                  <Tag className="h-4 w-4" />
                </IconButton>

                <IconButton
                  label={mode === 'checklist' ? 'Hide checkboxes' : 'Show checkboxes'}
                  size="sm"
                  onClick={handleToggleMode}
                >
                  {mode === 'checklist' ? (
                    <FileText className="h-4 w-4" />
                  ) : (
                    <CheckSquare className="h-4 w-4" />
                  )}
                </IconButton>
              </div>

              <button
                type="button"
                onClick={() => void commitAndCollapse()}
                className="rounded px-4 py-1.5 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
              >
                Close
              </button>
            </div>
          </div>

          <AppearancePicker
            isOpen={isAppearanceOpen}
            anchorEl={paletteAnchor}
            selectedColor={color}
            selectedBackground={background}
            onSelectColor={setColor}
            onSelectBackground={setBackground}
            onClose={() => setIsAppearanceOpen(false)}
          />

          <LabelPickerPopover
            isOpen={isLabelPickerOpen}
            anchorEl={labelAnchor}
            selectedLabelIds={labelIds}
            onToggleLabel={(id, checked) => {
              setLabelIds((prev) =>
                checked
                  ? prev.includes(id)
                    ? prev
                    : [...prev, id]
                  : prev.filter((item) => item !== id)
              );
            }}
            onClose={() => setIsLabelPickerOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
