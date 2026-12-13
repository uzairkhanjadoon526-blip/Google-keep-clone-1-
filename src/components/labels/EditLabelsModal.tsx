'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconButton } from '@/components/ui/IconButton';
import {
  createLabel,
  deleteLabel,
  listLabels,
  renameLabel,
} from '@/lib/db/repositories/labelRepository';
import { useUIStore } from '@/stores/uiStore';
import type { Label } from '@/types/domain';

interface EditableLabelRowProps {
  label: Label;
  onRequestDelete: (label: Label) => void;
}

function EditableLabelRow({ label, onRequestDelete }: EditableLabelRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(label.name);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftName(label.name);
      setError(null);
    }
  }, [label.name, isEditing]);

  const handleSave = async () => {
    const result = await renameLabel(label.id, draftName);
    if (!result.ok) {
      setError(result.error ?? 'Could not rename label');
      return;
    }
    setError(null);
    setIsEditing(false);
  };

  return (
    <div className="flex flex-col">
      <div className="group flex items-center gap-2 py-1">
        <IconButton
          label={`Delete label ${label.name}`}
          size="sm"
          onClick={() => onRequestDelete(label)}
        >
          <Trash2 className="h-4 w-4 group-hover:text-keep-text" />
        </IconButton>

        <input
          ref={inputRef}
          type="text"
          value={draftName}
          onFocus={() => setIsEditing(true)}
          onChange={(e) => {
            setDraftName(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSave();
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setDraftName(label.name);
              setIsEditing(false);
              inputRef.current?.blur();
            }
          }}
          aria-label={`Label name ${label.name}`}
          className="min-w-0 flex-1 border-b border-transparent bg-transparent py-1 text-sm font-medium text-keep-text focus:border-keep-border focus:outline-none"
        />

        {isEditing ? (
          <IconButton label="Rename label" size="sm" onClick={() => void handleSave()}>
            <Check className="h-4 w-4" />
          </IconButton>
        ) : (
          <IconButton
            label={`Edit label ${label.name}`}
            size="sm"
            onClick={() => {
              setIsEditing(true);
              window.requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            <Pencil className="h-4 w-4 opacity-70 group-hover:opacity-100" />
          </IconButton>
        )}
      </div>

      {error ? <p className="pl-10 text-xs text-red-500">{error}</p> : null}
    </div>
  );
}

/**
 * Google Keep "Edit labels" modal for creating, renaming, and deleting labels.
 */
export function EditLabelsModal() {
  const isOpen = useUIStore((s) => s.isEditLabelsOpen);
  const closeModal = useUIStore((s) => s.closeEditLabelsModal);

  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [labelToDelete, setLabelToDelete] = useState<Label | null>(null);
  const newInputRef = useRef<HTMLInputElement>(null);

  const labels = useLiveQuery(async () => {
    if (typeof window === 'undefined') return [];
    return listLabels();
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setNewName('');
      setCreateError(null);
      setLabelToDelete(null);
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      newInputRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !labelToDelete) {
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, labelToDelete, closeModal]);

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setCreateError('Enter a label name');
      return;
    }
    const existing = (labels ?? []).find(
      (l) => l.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setCreateError(`Label "${existing.name}" already exists.`);
      return;
    }
    await createLabel(trimmed);
    setNewName('');
    setCreateError(null);
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit labels"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) closeModal();
        }}
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      >
        <div className="flex max-h-[80dvh] w-full max-w-[320px] flex-col rounded-xl border border-keep-border bg-keep-elevated shadow-keep-elevated">
          <div className="px-4 pb-2 pt-4">
            <h2 className="text-base font-medium text-keep-text">Edit labels</h2>

            {/* Create Label Row */}
            <div className="mt-3 flex items-center gap-2">
              <IconButton
                label="Clear new label input"
                size="sm"
                onClick={() => {
                  setNewName('');
                  setCreateError(null);
                  newInputRef.current?.focus();
                }}
              >
                {newName ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              </IconButton>

              <input
                ref={newInputRef}
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (createError) setCreateError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreate();
                  }
                }}
                placeholder="Create new label"
                aria-label="Create new label"
                className="min-w-0 flex-1 border-b border-keep-border bg-transparent py-1 text-sm text-keep-text placeholder:text-keep-text-secondary focus:border-keep-text focus:outline-none"
              />

              <IconButton label="Create label" size="sm" onClick={() => void handleCreate()}>
                <Check className="h-4 w-4" />
              </IconButton>
            </div>

            {createError ? (
              <p className="mt-1 pl-10 text-xs text-red-500">{createError}</p>
            ) : null}
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-1">
            {(labels ?? []).length === 0 ? (
              <div className="flex items-center gap-2 py-4 text-xs text-keep-text-muted">
                <Tag className="h-3.5 w-3.5" />
                <span>No labels created yet</span>
              </div>
            ) : (
              <div className="flex flex-col">
                {(labels ?? []).map((label) => (
                  <EditableLabelRow
                    key={label.id}
                    label={label}
                    onRequestDelete={setLabelToDelete}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end border-t border-keep-border/70 px-4 py-2.5">
            <button
              type="button"
              onClick={closeModal}
              className="rounded px-4 py-1.5 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
            >
              Done
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(labelToDelete)}
        title={`Delete "${labelToDelete?.name ?? ''}"?`}
        description="We'll delete this label and remove it from all of your Keep notes. Your notes won't be deleted."
        confirmLabel="Delete"
        destructive
        onCancel={() => setLabelToDelete(null)}
        onConfirm={async () => {
          if (!labelToDelete) return;
          const id = labelToDelete.id;
          setLabelToDelete(null);
          await deleteLabel(id);
        }}
      />
    </>
  );
}
