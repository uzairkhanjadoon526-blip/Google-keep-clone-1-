import { db, nowIso } from '@/lib/db/dexie';
import type { SyncOperation, SyncTableName } from '@/types/domain';

/**
 * Records a local mutation in `sync_outbox` inside the caller's Dexie transaction.
 */
export async function enqueueOutbox(
  table_name: SyncTableName,
  record_id: string,
  operation: SyncOperation,
  payload: Record<string, unknown>
): Promise<void> {
  await db.sync_outbox.add({
    table_name,
    record_id,
    operation,
    payload,
    retry_count: 0,
    last_error: null,
    created_at: nowIso(),
  });
}
