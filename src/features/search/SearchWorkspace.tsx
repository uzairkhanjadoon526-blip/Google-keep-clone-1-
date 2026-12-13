'use client';

import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckSquare, Link2, Pin, Search, Tag, X } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { NoteModal } from '@/components/notes/NoteModal';
import { SectionedNoteGrid } from '@/components/notes/SectionedNoteGrid';
import { useChecklistMap } from '@/features/notes/useChecklistMap';
import { useNoteLabelsMap } from '@/features/notes/useNoteLabelsMap';
import { useAttachmentMap } from '@/features/notes/useAttachmentMap';
import { useVoiceRecordingMap } from '@/features/notes/useVoiceRecordingMap';
import { NOTE_COLORS, type NoteColorKey } from '@/lib/constants/colors';
import { listLabels } from '@/lib/db/repositories/labelRepository';
import { listSearchableNotes } from '@/lib/db/repositories/noteRepository';
import { parseTextWithLinks } from '@/lib/utils/linkify';
import { cn } from '@/lib/utils/cn';
import { useUIStore, type SearchTypeFilter } from '@/stores/uiStore';

const TYPE_OPTIONS: readonly {
  key: SearchTypeFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'lists', label: 'Lists', icon: CheckSquare },
  { key: 'links', label: 'Links', icon: Link2 },
  { key: 'pinned', label: 'Pinned', icon: Pin },
];

function containsUrl(text: string): boolean {
  return parseTextWithLinks(text).some((seg) => seg.type === 'url');
}

/**
 * Google Keep Search & Filter workspace with Type/Label/Color visual tiles and instant full-text filtering.
 */
export function SearchWorkspace() {
  const searchQuery = useUIStore((s) => s.searchQuery);
  const searchFilter = useUIStore((s) => s.searchFilter);
  const setSearchFilter = useUIStore((s) => s.setSearchFilter);
  const clearSearchFilters = useUIStore((s) => s.clearSearchFilters);

  const allNotes = useLiveQuery(async () => {
    if (typeof window === 'undefined') return undefined;
    return listSearchableNotes();
  }, []);

  const allLabels = useLiveQuery(async () => {
    if (typeof window === 'undefined') return [];
    return listLabels();
  }, []);

  const checklistItemsByNoteId = useChecklistMap(allNotes);
  const labelsByNoteId = useNoteLabelsMap(allNotes);
  const attachmentsByNoteId = useAttachmentMap(allNotes);
  const voiceRecordingsByNoteId = useVoiceRecordingMap(allNotes);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilter = Boolean(
    searchFilter.type || searchFilter.labelId || searchFilter.color
  );
  const isFiltering = trimmedQuery.length > 0 || hasActiveFilter;

  const usedColors = useMemo(() => {
    const present = new Set<NoteColorKey>((allNotes ?? []).map((n) => n.color));
    return NOTE_COLORS.filter((c) => present.has(c.key));
  }, [allNotes]);

  const activeLabelName = useMemo(() => {
    if (!searchFilter.labelId) return null;
    return (allLabels ?? []).find((l) => l.id === searchFilter.labelId)?.name ?? 'Label';
  }, [allLabels, searchFilter.labelId]);

  const activeColorName = useMemo(() => {
    if (!searchFilter.color) return null;
    return NOTE_COLORS.find((c) => c.key === searchFilter.color)?.label ?? searchFilter.color;
  }, [searchFilter.color]);

  const matchingNotes = useMemo(() => {
    if (!allNotes || !isFiltering) return [];

    return allNotes.filter((note) => {
      const items = checklistItemsByNoteId[note.id] ?? [];
      const labels = labelsByNoteId[note.id] ?? [];

      if (searchFilter.type === 'lists' && note.type !== 'checklist') return false;
      if (searchFilter.type === 'pinned' && !note.is_pinned) return false;
      if (searchFilter.type === 'links') {
        const hasLink =
          containsUrl(note.content) ||
          containsUrl(note.title) ||
          items.some((item) => containsUrl(item.text));
        if (!hasLink) return false;
      }

      if (
        searchFilter.labelId &&
        !labels.some((l) => l.id === searchFilter.labelId)
      ) {
        return false;
      }

      if (searchFilter.color && note.color !== searchFilter.color) {
        return false;
      }

      if (trimmedQuery) {
        const haystacks = [
          note.title,
          note.content,
          ...items.map((item) => item.text),
          ...labels.map((label) => label.name),
        ];
        const matched = haystacks.some((text) =>
          text.toLowerCase().includes(trimmedQuery)
        );
        if (!matched) return false;
      }

      return true;
    });
  }, [
    allNotes,
    isFiltering,
    checklistItemsByNoteId,
    labelsByNoteId,
    searchFilter,
    trimmedQuery,
  ]);

  if (allNotes === undefined) {
    return <div className="py-16 text-center text-sm text-keep-text-muted">Loading search...</div>;
  }

  return (
    <>
      {!isFiltering ? (
        <div className="mx-auto max-w-[700px] space-y-6">
          {/* Types Filter Card */}
          <section className="overflow-hidden rounded-xl border border-keep-border bg-keep-elevated">
            <h2 className="px-4 pb-2 pt-3 text-xs font-medium uppercase tracking-wider text-keep-text-secondary">
              Types
            </h2>
            <div className="grid grid-cols-3 gap-1 p-2">
              {TYPE_OPTIONS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSearchFilter({ type: key })}
                  className="flex flex-col items-center justify-center gap-2 rounded-lg bg-keep-search/60 px-3 py-5 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
                >
                  <Icon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Labels Filter Card */}
          {(allLabels ?? []).length > 0 ? (
            <section className="overflow-hidden rounded-xl border border-keep-border bg-keep-elevated">
              <h2 className="px-4 pb-2 pt-3 text-xs font-medium uppercase tracking-wider text-keep-text-secondary">
                Labels
              </h2>
              <div className="grid grid-cols-2 gap-1 p-2 sm:grid-cols-3">
                {(allLabels ?? []).map((label) => (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => setSearchFilter({ labelId: label.id })}
                    className="flex items-center gap-3 rounded-lg bg-keep-search/50 px-3 py-3 text-left text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
                  >
                    <Tag className="h-4 w-4 shrink-0 text-keep-text-secondary" />
                    <span className="truncate">{label.name}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {/* Colors Filter Card */}
          {usedColors.length > 0 ? (
            <section className="overflow-hidden rounded-xl border border-keep-border bg-keep-elevated">
              <h2 className="px-4 pb-2 pt-3 text-xs font-medium uppercase tracking-wider text-keep-text-secondary">
                Colors
              </h2>
              <div className="flex flex-wrap gap-3 px-4 pb-4 pt-2">
                {usedColors.map((swatch) => (
                  <button
                    key={swatch.key}
                    type="button"
                    aria-label={`Filter by color ${swatch.label}`}
                    title={swatch.label}
                    onClick={() => setSearchFilter({ color: swatch.key })}
                    style={{ backgroundColor: swatch.cssVar }}
                    className={cn(
                      'h-10 w-10 rounded-full border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent',
                      swatch.key === 'default'
                        ? 'border-keep-border'
                        : 'border-black/15 dark:border-white/20'
                    )}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {allNotes.length === 0 ? (
            <EmptyState
              icon={Search}
              message="Search your notes, checklists, and labels"
              submessage="Create notes first, then filter by keyword, type, label, or color."
              className="min-h-[28vh]"
            />
          ) : null}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active Filter Pills */}
          {hasActiveFilter ? (
            <div className="mx-auto flex max-w-[700px] flex-wrap items-center gap-2">
              {searchFilter.type ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-keep-border bg-keep-elevated px-3 py-1 text-xs font-medium text-keep-text">
                  <span>
                    Type:{' '}
                    {TYPE_OPTIONS.find((t) => t.key === searchFilter.type)?.label}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove type filter"
                    onClick={() => setSearchFilter({ type: null })}
                    className="rounded-full p-0.5 hover:bg-keep-hover"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ) : null}

              {searchFilter.labelId ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-keep-border bg-keep-elevated px-3 py-1 text-xs font-medium text-keep-text">
                  <span>Label: {activeLabelName}</span>
                  <button
                    type="button"
                    aria-label="Remove label filter"
                    onClick={() => setSearchFilter({ labelId: null })}
                    className="rounded-full p-0.5 hover:bg-keep-hover"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ) : null}

              {searchFilter.color ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-keep-border bg-keep-elevated px-3 py-1 text-xs font-medium text-keep-text">
                  <span>Color: {activeColorName}</span>
                  <button
                    type="button"
                    aria-label="Remove color filter"
                    onClick={() => setSearchFilter({ color: null })}
                    className="rounded-full p-0.5 hover:bg-keep-hover"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ) : null}

              <button
                type="button"
                onClick={clearSearchFilters}
                className="rounded px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-500/10 dark:text-blue-400"
              >
                Clear all
              </button>
            </div>
          ) : null}

          {matchingNotes.length === 0 ? (
            <EmptyState icon={Search} message="No matching notes" />
          ) : (
            <SectionedNoteGrid
              notes={matchingNotes}
              checklistItemsByNoteId={checklistItemsByNoteId}
              labelsByNoteId={labelsByNoteId}
              attachmentsByNoteId={attachmentsByNoteId}
              voiceRecordingsByNoteId={voiceRecordingsByNoteId}
              showArchiveSection
            />
          )}
        </div>
      )}

      <NoteModal />
    </>
  );
}
