import { Suspense } from 'react';
import { NotesWorkspace } from '@/features/notes/NotesWorkspace';

export default function NotesPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-keep-text-muted">Loading notes...</div>}>
      <NotesWorkspace />
    </Suspense>
  );
}
