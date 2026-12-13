import { Lightbulb } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';

export default function NotesPage() {
  return (
    <EmptyState
      icon={Lightbulb}
      message="Notes you add appear here"
    />
  );
}
