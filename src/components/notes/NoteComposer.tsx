'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AutoGrowTextarea } from '@/components/notes/AutoGrowTextarea';
import { createTextNote } from '@/lib/db/repositories/noteRepository';

interface NoteComposerProps {
  forceExpand?: boolean;
  onExpandHandled?: () => void;
}

/**
 * Google Keep inline "Take a note..." bar that expands into a title + body editor and saves on close.
 */
export function NoteComposer({ forceExpand = false, onExpandHandled }: NoteComposerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const contentInputRef = useRef<HTMLTextAreaElement>(null);
  const draftRef = useRef({ title: '', content: '' });

  useEffect(() => {
    draftRef.current = { title, content };
  }, [title, content]);

  const commitAndCollapse = useCallback(async () => {
    const trimmedTitle = draftRef.current.title.trim();
    const rawContent = draftRef.current.content;
    const hasContent = trimmedTitle.length > 0 || rawContent.trim().length > 0;

    setIsExpanded(false);
    setTitle('');
    setContent('');

    if (!hasContent || isSaving) return;

    setIsSaving(true);
    try {
      await createTextNote({
        title: trimmedTitle,
        content: rawContent.trimEnd(),
      });
    } finally {
      setIsSaving(false);
    }
  }, [isSaving]);

  useEffect(() => {
    if (!forceExpand) return;
    setIsExpanded(true);
    const frame = window.requestAnimationFrame(() => {
      contentInputRef.current?.focus();
    });
    onExpandHandled?.();
    return () => window.cancelAnimationFrame(frame);
  }, [forceExpand, onExpandHandled]);

  useEffect(() => {
    if (!isExpanded) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        void commitAndCollapse();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        void commitAndCollapse();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded, commitAndCollapse]);

  const handleExpand = () => {
    setIsExpanded(true);
    window.requestAnimationFrame(() => {
      contentInputRef.current?.focus();
    });
  };

  return (
    <div ref={containerRef} className="mx-auto mb-8 w-full max-w-[600px]">
      {!isExpanded ? (
        <button
          type="button"
          onClick={handleExpand}
          className="flex h-12 w-full items-center rounded-lg border border-keep-border bg-keep-elevated px-4 text-left text-[15px] font-medium text-keep-text-secondary shadow-keep-card transition-shadow hover:shadow-keep-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
        >
          Take a note...
        </button>
      ) : (
        <div className="rounded-lg border border-keep-border bg-keep-elevated px-4 pb-2 pt-3 shadow-keep-elevated">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            aria-label="Note title"
            className="mb-2.5 w-full bg-transparent text-base font-medium text-keep-text placeholder:text-keep-text-secondary focus:outline-none"
          />

          <AutoGrowTextarea
            ref={contentInputRef}
            value={content}
            onValueChange={setContent}
            placeholder="Take a note..."
            aria-label="Note content"
            rows={2}
            className="text-sm leading-relaxed text-keep-text placeholder:text-keep-text-secondary"
          />

          <div className="mt-3 flex items-center justify-end">
            <button
              type="button"
              onClick={() => void commitAndCollapse()}
              className="rounded px-4 py-1.5 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
