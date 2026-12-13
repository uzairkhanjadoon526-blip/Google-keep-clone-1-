import { Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';

export default function TrashPage() {
  return (
    <div className="space-y-4">
      <p className="text-center text-sm italic text-keep-text-secondary">
        Notes in Trash are deleted after 7 days.
      </p>
      <EmptyState icon={Trash2} message="No notes in Trash" />
    </div>
  );
}
