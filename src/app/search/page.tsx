'use client';

import { Search } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';
import { useUIStore } from '@/stores/uiStore';

export default function SearchPage() {
  const searchQuery = useUIStore((s) => s.searchQuery);
  const trimmed = searchQuery.trim();

  return (
    <EmptyState
      icon={Search}
      message={
        trimmed.length > 0
          ? `No matching notes for "${trimmed}"`
          : 'Search your notes, checklists, and labels'
      }
      submessage={
        trimmed.length === 0
          ? 'Type in the search bar above to filter across your workspace.'
          : undefined
      }
    />
  );
}
