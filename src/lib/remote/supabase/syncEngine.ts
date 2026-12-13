import { getSupabaseClient } from '@/lib/remote/supabase/client';
import { db } from '@/lib/db/dexie';
import type { SyncOutboxEntry, SyncTableName } from '@/types/domain';

const BATCH_SIZE = 50;

/**
 * Returns the last sync timestamp, or null if never synced.
 */
async function getLastSyncAt(): Promise<string | null> {
  const meta = await db.sync_meta.get('last_sync_at');
  return meta ? meta.value : null;
}

/**
 * Sets the last sync timestamp.
 */
async function setLastSyncAt(timestamp: string): Promise<void> {
  await db.sync_meta.put({ key: 'last_sync_at', value: timestamp });
}

/**
 * Pushes pending local changes from sync_outbox to Supabase.
 * Returns the number of successfully pushed items.
 */
export async function pushChanges(): Promise<{ pushed: number; errors: string[] }> {
  let pushed = 0;
  const errors: string[] = [];

  const unsynced = await db.sync_outbox
    .where('retry_count')
    .below(5)
    .sortBy('created_at');

  if (unsynced.length === 0) return { pushed: 0, errors: [] };

  // Group by table for batch operations
  const byTable: Record<SyncTableName, SyncOutboxEntry[]> = {
    notes: [],
    checklist_items: [],
    labels: [],
    note_labels: [],
    reminders: [],
    attachments: [],
    voice_recordings: [],
    local_blobs: [],
  };

  for (const entry of unsynced) {
    if (entry.table_name in byTable) {
      byTable[entry.table_name as SyncTableName].push(entry);
    }
  }

  for (const [table, entries] of Object.entries(byTable)) {
    if (entries.length === 0) continue;

    for (let i = 0; i < entries.length; i += BATCH_SIZE) {
      const batch = entries.slice(i, i + BATCH_SIZE);
      for (const entry of batch) {
        try {
          if (entry.operation === 'upsert') {
            const { error } = await getSupabaseClient()
              .from(entry.table_name)
              .upsert(entry.payload as never, { onConflict: 'id' });
            if (error) throw error;
          } else if (entry.operation === 'delete') {
            const { error } = await getSupabaseClient()
              .from(entry.table_name)
              .delete()
              .eq('id', entry.record_id);
            if (error) throw error;
          }

          await db.sync_outbox.delete(entry.id!);
          pushed++;
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Unknown sync error';
          errors.push(`${entry.table_name}:${entry.record_id}: ${message}`);

          await db.sync_outbox.update(entry.id!, {
            retry_count: (entry.retry_count ?? 0) + 1,
            last_error: message,
          });
        }
      }
    }
  }

  return { pushed, errors };
}

/**
 * Pulls remote changes from Supabase since the last sync timestamp.
 * Returns the number of pulled items.
 */
export async function pullChanges(): Promise<{ pulled: number; errors: string[] }> {
  let pulled = 0;
  const errors: string[] = [];
  const lastSyncAt = await getLastSyncAt();
  const now = new Date().toISOString();

  const tables: SyncTableName[] = [
    'notes',
    'checklist_items',
    'labels',
    'note_labels',
    'reminders',
    'attachments',
  ];

  for (const table of tables) {
    try {
      let query = getSupabaseClient().from(table).select('*');

      if (lastSyncAt) {
        query = query.gt('updated_at', lastSyncAt);
      }

      const { data, error } = await query;
      if (error) throw error;

      const rows = (data ?? []) as Array<Record<string, unknown>>;

      for (const row of rows) {
        try {
          const id = row.id as string;

          // Soft-delete handling: if deleted_at is set, remove locally
          if (row.deleted_at) {
            await db.table(table).delete(id);
            continue;
          }

          // Upsert the row
          await db.table(table).put(row as never);
          pulled++;
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unknown pull error';
          errors.push(`${table}:${row.id}: ${message}`);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown table error';
      errors.push(`${table}: ${message}`);
    }
  }

  await setLastSyncAt(now);
  return { pulled, errors };
}

/**
 * Full sync: push local changes, then pull remote changes.
 */
export async function syncAll(): Promise<{
  pushed: number;
  pulled: number;
  errors: string[];
}> {
  const pushResult = await pushChanges();
  const pullResult = await pullChanges();

  return {
    pushed: pushResult.pushed,
    pulled: pullResult.pulled,
    errors: [...pushResult.errors, ...pullResult.errors],
  };
}
