import { createId, db, LOCAL_USER_ID, nowIso } from '@/lib/db/dexie';
import { enqueueOutbox } from '@/lib/db/outbox';
import type { Attachment } from '@/types/domain';

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const THUMBNAIL_MAX_DIMENSION = 400;

/**
 * Stores a Blob in the local_blobs table and returns its id.
 */
async function storeBlob(
  blob: Blob,
  mimeType: string
): Promise<string> {
  const id = createId();
  await db.local_blobs.put({
    id,
    mime_type: mimeType,
    blob,
    uploaded: false,
  });
  await enqueueOutbox('local_blobs', id, 'upsert', {
    id,
    mime_type: mimeType,
    uploaded: false,
  });
  return id;
}

/**
 * Creates a thumbnail Blob (downscaled) from an image Blob using canvas.
 * Returns null if thumbnail creation fails (e.g., non-image blob).
 */
async function createThumbnailBlob(blob: Blob): Promise<{ blob: Blob; mimeType: string } | null> {
  if (!blob.type.startsWith('image/')) return null;

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      const scale = Math.min(
        1,
        THUMBNAIL_MAX_DIMENSION / img.width,
        THUMBNAIL_MAX_DIMENSION / img.height
      );
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (thumbnail) => {
          if (!thumbnail) {
            resolve(null);
            return;
          }
          resolve({ blob: thumbnail, mimeType: 'image/jpeg' });
        },
        'image/jpeg',
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/**
 * Input for creating an attachment.
 */
export interface CreateAttachmentInput {
  noteId: string;
  file: File;
}

/**
 * Creates an attachment for a note: stores the original blob and an optional
 * thumbnail, records the attachment row, and enqueues outbox mutations.
 */
export async function createAttachment(
  input: CreateAttachmentInput
): Promise<Attachment> {
  const { noteId, file } = input;
  const timestamp = nowIso();
  const attachmentId = createId();

  // Validate file size
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error(`Image too large (max ${MAX_IMAGE_SIZE_BYTES / 1024 / 1024} MB).`);
  }

  // Convert File to Blob (File extends Blob, so this works directly)
  const blob = file.slice(0, file.size, file.type);
  const localBlobId = await storeBlob(blob, file.type);

  // Create thumbnail
  let thumbnailBlobId: string | null = null;
  try {
    const thumb = await createThumbnailBlob(file);
    if (thumb) {
      thumbnailBlobId = await storeBlob(thumb.blob, thumb.mimeType);
    }
  } catch {
    // Thumbnail creation is best-effort; proceed without it.
  }

  const attachment: Attachment = {
    id: attachmentId,
    note_id: noteId,
    user_id: LOCAL_USER_ID,
    file_type: file.type,
    file_name: file.name,
    file_size: file.size,
    local_blob_id: localBlobId,
    thumbnail_blob_id: thumbnailBlobId,
    uploaded: false,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
  };

  await db.transaction(
    'rw',
    db.attachments,
    db.local_blobs,
    db.sync_outbox,
    async () => {
      await db.attachments.put(attachment);
      await enqueueOutbox('attachments', attachment.id, 'upsert', {
        ...attachment,
      });
    }
  );

  return attachment;
}

/**
 * Lists active (non-deleted) attachments for a note, ordered by created_at.
 */
export async function getAttachmentsByNoteId(
  noteId: string
): Promise<Attachment[]> {
  const attachments = await db.attachments
    .where('note_id')
    .equals(noteId)
    .filter((a) => a.user_id === LOCAL_USER_ID)
    .toArray();
  return attachments
    .filter((a) => !a.deleted_at)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/**
 * Returns a single active attachment by ID.
 */
export async function getAttachmentById(
  id: string
): Promise<Attachment | undefined> {
  const attachment = await db.attachments.get(id);
  if (
    !attachment ||
    attachment.deleted_at ||
    attachment.user_id !== LOCAL_USER_ID
  )
    return undefined;
  return attachment;
}

/**
 * Returns the blob data for a stored blob id.
 */
export async function getBlob(blobId: string): Promise<Blob | null> {
  const entry = await db.local_blobs.get(blobId);
  if (!entry) return null;
  return entry.blob ?? null;
}

/**
 * Soft-deletes an attachment and its associated blobs.
 */
export async function deleteAttachment(attachmentId: string): Promise<void> {
  await db.transaction(
    'rw',
    db.attachments,
    db.local_blobs,
    db.sync_outbox,
    async () => {
      const attachment = await db.attachments.get(attachmentId);
      if (
        !attachment ||
        attachment.deleted_at ||
        attachment.user_id !== LOCAL_USER_ID
      )
        return;

      const timestamp = nowIso();
      const deleted: Attachment = {
        ...attachment,
        deleted_at: timestamp,
        updated_at: timestamp,
      };
      await db.attachments.put(deleted);
      await enqueueOutbox('attachments', attachmentId, 'delete', {
        ...deleted,
      });

      // Mark blobs as deleted (soft)
      await db.local_blobs.update(attachment.local_blob_id, { uploaded: false });
      if (attachment.thumbnail_blob_id) {
        await db.local_blobs.update(attachment.thumbnail_blob_id, {
          uploaded: false,
        });
      }
    }
  );
}

/**
 * Marks an attachment as uploaded (synced to cloud storage).
 */
export async function markAttachmentUploaded(
  attachmentId: string
): Promise<void> {
  await db.transaction('rw', db.attachments, db.local_blobs, async () => {
    const attachment = await db.attachments.get(attachmentId);
    if (
      !attachment ||
      attachment.deleted_at ||
      attachment.user_id !== LOCAL_USER_ID
    )
      return;

    const updated: Attachment = {
      ...attachment,
      uploaded: true,
      updated_at: nowIso(),
    };
    await db.attachments.put(updated);

    if (attachment.local_blob_id) {
      await db.local_blobs.update(attachment.local_blob_id, {
        uploaded: true,
      });
    }
    if (attachment.thumbnail_blob_id) {
      await db.local_blobs.update(attachment.thumbnail_blob_id, {
        uploaded: true,
      });
    }
  });
}
