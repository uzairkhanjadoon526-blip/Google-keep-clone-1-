import { Archive } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';

export default function ArchivePage() {
  return (
    <EmptyState
      icon={Archive}
      message="Your archived notes appear here"
    />
  );
}
