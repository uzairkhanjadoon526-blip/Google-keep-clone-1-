import { Bell } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';

export default function RemindersPage() {
  return (
    <EmptyState
      icon={Bell}
      message="Notes with upcoming reminders appear here"
    />
  );
}
