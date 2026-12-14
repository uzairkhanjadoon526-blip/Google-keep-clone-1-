import { LabelWorkspace } from '@/features/notes/LabelWorkspace';

export async function generateStaticParams() {
  return [{ id: '' }];
}

export default async function LabelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const labelId = decodeURIComponent(id);

  return <LabelWorkspace labelId={labelId} />;
}
