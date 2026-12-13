'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Image, Plus, X } from 'lucide-react';
import { createAttachment } from '@/lib/db/repositories/attachmentRepository';
import { cn } from '@/lib/utils/cn';

const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif';

interface AttachmentPickerProps {
  noteId?: string;
  onFileSelect?: (file: File, previewUrl: string) => void;
  className?: string;
}

/**
 * Image attachment picker. When `noteId` is provided, the selected image is
 * attached to the note via `createAttachment`. Otherwise, the selected file
 * and preview URL are returned via `onFileSelect` for the parent to handle
 * (used by the note composer, where the note does not exist yet).
 */
export function AttachmentPicker({
  noteId,
  onFileSelect,
  className,
}: AttachmentPickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleTriggerClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    },
    []
  );

  const handleRemove = useCallback(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [previewUrl]);

  const handleAttach = useCallback(async () => {
    if (!selectedFile) return;
    try {
      if (noteId) {
        await createAttachment({ noteId, file: selectedFile });
        onFileSelect?.(
          selectedFile,
          previewUrl ?? URL.createObjectURL(selectedFile.slice(0, selectedFile.size, selectedFile.type))
        );
      } else {
        onFileSelect?.(selectedFile, previewUrl ?? '');
      }
      handleRemove();
    } catch {
      handleRemove();
    }
  }, [selectedFile, noteId, previewUrl, onFileSelect, handleRemove]);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      <button
        type="button"
        onClick={handleTriggerClick}
        className="inline-flex items-center gap-2 rounded-md border border-keep-border bg-transparent px-3 py-2 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>Attach image</span>
      </button>

      {previewUrl && selectedFile ? (
        <div className="flex items-center justify-between gap-2 rounded-md border border-keep-border bg-keep-elevated p-2">
          <div className="flex items-center gap-2">
            <Image className="h-5 w-5 shrink-0 text-keep-text-secondary" />
            <span className="text-xs truncate text-keep-text">{selectedFile.name}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleAttach}
              className="rounded-md bg-transparent px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 transition-colors hover:bg-blue-500/10 dark:hover:bg-blue-500/10"
            >
              {noteId ? 'Attach' : 'Add'}
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="rounded-md bg-transparent px-2 py-1 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover hover:text-keep-text"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
