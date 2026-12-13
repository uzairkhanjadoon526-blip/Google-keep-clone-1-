'use client';

import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, Loader2 } from 'lucide-react';
import { syncAll } from '@/lib/remote/supabase/syncEngine';
import { getCurrentUser } from '@/lib/remote/supabase/auth';
import { cn } from '@/lib/utils/cn';

export function SyncStatus() {
  const [status, setStatus] = useState<'synced' | 'syncing' | 'offline' | 'error'>(
    'synced'
  );
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const mounted = true;

    const init = async () => {
      const user = await getCurrentUser();
      if (!mounted || !user) {
        setStatus('offline');
        return;
      }
      setStatus('synced');
    };

    init();
  }, []);

  const handleSync = async () => {
    setStatus('syncing');
    try {
      const result = await syncAll();
      setStatus(result.errors.length > 0 ? 'error' : 'synced');
      setLastSync(new Date().toISOString());
    } catch {
      setStatus('error');
    }
  };

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOnline) {
    return (
      <div className="ml-2 flex items-center gap-1">
        <CloudOff className="h-4 w-4 text-keep-text-muted" />
        <span className="text-[10px] text-keep-text-muted">Offline</span>
      </div>
    );
  }

  return (
    <div className="ml-2 flex items-center gap-1">
      <button
        type="button"
        onClick={handleSync}
        disabled={status === 'syncing'}
        className="flex items-center gap-1 rounded-md bg-transparent px-2 py-1 text-[10px] font-medium transition-colors hover:bg-keep-hover"
        aria-label={status === 'syncing' ? 'Syncing…' : 'Sync now'}
      >
        {status === 'syncing' ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : status === 'error' ? (
          <CloudOff className="h-3 w-3 text-red-500" />
        ) : (
          <Cloud className="h-3 w-3 text-keep-text-secondary" />
        )}
        <span className={cn('text-[10px]', status === 'error' && 'text-red-500')}>
          {status === 'syncing' ? 'Syncing…' : status === 'error' ? 'Sync error' : 'Synced'}
        </span>
      </button>
    </div>
  );
}
