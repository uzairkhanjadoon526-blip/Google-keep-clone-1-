import { Tag } from 'lucide-react';
import { EmptyState } from '@/components/layout/EmptyState';

export default async function LabelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const labelName = decodeURIComponent(id);

  return (
    <EmptyState
      icon={Tag}
      message={`No notes with label "${labelName}" yet`}
    />
  );
}
