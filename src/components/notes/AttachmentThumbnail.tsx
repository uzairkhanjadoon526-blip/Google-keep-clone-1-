'use client';

import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { getBlob } from '@/lib/db/repositories/attachmentRepository';

interface AttachmentThumbnailProps {
  attachment: {
    local_blob_id: string;
    thumbnail_blob_id: string | null;
    file_name: string;
  };
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Renders an attachment thumbnail without the brief broken-image flash that
 * occurs when an `` starts with `src=""` and backfills via `onError`.
 * The thumbnail blob (falling back to the full blob) is loaded first and set
 * as the image src once available; a colored placeholder shows in the meantime.
 * Object URLs are revoked on unmount to avoid leaking memory.
 */
export function AttachmentThumbnail({
  attachment,
  className,
  style,
}: AttachmentThumbnailProps) {
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const blobId = attachment.thumbnail_blob_id ?? attachment.local_blob_id;
      const blob = await getBlob(blobId);
      if (cancelled || !blob) return;
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setImageUrl(url);
    };
    void load();
    return () => {
      cancelled = true;
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  }, [attachment.thumbnail_blob_id, attachment.local_blob_id]);

  return (
    <img
      src={imageUrl}
      alt={attachment.file_name}
      className={cn('rounded object-cover', className)}
      style={{ backgroundColor: '#e5e7eb', ...style }}
      loading="lazy"
      decoding="async"
    />
  );
}
