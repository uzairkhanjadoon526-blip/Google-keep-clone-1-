'use client';

import React, { useEffect, useState } from 'react';
import { syncAll } from '@/lib/remote/supabase/syncEngine';
import {
  getCurrentUser,
  signOut,
  onAuthStateChange,
} from '@/lib/remote/supabase/auth';
import { setCurrentUserId } from '@/lib/db/dexie';
import { useRouter } from 'next/navigation';
import { useUIStore } from '@/stores/uiStore';
import { exportNotes, importNotes } from '@/lib/utils/export';
import { Cloud, Download, Upload, LogOut, User, Grid, List, AlertCircle, CheckCircle, Sun, Moon } from 'lucide-react';

export function SettingsPage() {
  const router = useRouter();
  const theme = useUIStore((s) => s.theme);
  const viewMode = useUIStore((s) => s.viewMode);
  const setTheme = useUIStore((s) => s.setTheme);
  const setViewMode = useUIStore((s) => s.setViewMode);
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email: string | null;
  } | null>(null);
  const [syncStatus, setSyncStatus] = useState<
    'idle' | 'syncing' | 'success' | 'error'
  >('idle');
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      const user = await getCurrentUser();
      if (mounted) {
        setCurrentUser(user);
      }
    };

    initAuth();

    const unsubscribe = onAuthStateChange((user) => {
      if (!mounted) return;
      setCurrentUser(user);
      if (user) {
        setCurrentUserId(user.id);
      } else {
        setCurrentUserId('local');
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const last = localStorage.getItem('keep-last-sync');
    if (last) {
      setLastSync(last);
    }
  }, []);

  const handleSync = async () => {
    setSyncStatus('syncing');
    try {
      const result = await syncAll();
      if (result.errors.length > 0) {
        setSyncStatus('error');
      } else {
        setSyncStatus('success');
        setLastSync(new Date().toISOString());
        localStorage.setItem('keep-last-sync', new Date().toISOString());
      }
    } catch {
      setSyncStatus('error');
    }
    setTimeout(() => setSyncStatus('idle'), 3000);
  };

  const handleExport = async () => {
    try {
      const json = await exportNotes();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `keep-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setImportError('Export failed: ' + (e as Error).message);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError(null);
    setImportSuccess(false);

    try {
      const text = await file.text();
      await importNotes(text);
      setImportSuccess(true);
      setImportError(null);
      e.target.value = '';
    } catch (err) {
      setImportError('Import failed: ' + (err as Error).message);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setCurrentUser(null);
    setCurrentUserId('local');
    router.push('/auth/sign-in');
  };

  return (
    <div className="min-h-dvh bg-keep-bg text-keep-text">
      <div className="max-w-[600px] mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-[22px] font-normal tracking-tight text-keep-text">
            Settings
          </h1>
          <p className="mt-1 text-sm text-keep-text-secondary">
            Manage your Keep Notes preferences and data
          </p>
        </div>

        {/* Account section */}
        <section className="mb-6 rounded-xl border border-keep-border bg-keep-elevated p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Account
          </h2>
          {currentUser ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-keep-text-secondary" />
                <div>
                  <p className="text-sm font-medium text-keep-text">
                    {currentUser.email}
                  </p>
                  <p className="text-xs text-keep-text-muted">
                    User ID: {currentUser.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 rounded-md border border-transparent bg-transparent px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 dark:hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 text-sm text-keep-text-secondary">
              <User className="h-5 w-5" />
              <span>Not signed in</span>
            </div>
          )}
        </section>

        {/* Appearance section */}
        <section className="mb-6 rounded-xl border border-keep-border bg-keep-elevated p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Appearance
          </h2>

          {/* Theme */}
          <div className="mb-4">
            <label className="flex items-center justify-between">
              <span className="text-sm text-keep-text">Theme</span>
              <button
                type="button"
                onClick={() => {
                  const next =
                    theme === 'system'
                      ? 'light'
                      : theme === 'light'
                        ? 'dark'
                        : 'system';
                  setTheme(next);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-keep-border bg-transparent px-2.5 py-1 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover"
              >
                {theme === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                <span>{theme.charAt(0).toUpperCase() + theme.slice(1)}</span>
              </button>
            </label>
          </div>

          {/* View mode */}
          <div>
            <label className="flex items-center justify-between">
              <span className="text-sm text-keep-text">Default view</span>
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
                className="inline-flex items-center gap-1 rounded-md border border-keep-border bg-transparent px-2.5 py-1 text-xs text-keep-text-secondary transition-colors hover:bg-keep-hover"
              >
                {viewMode === 'grid' ? <Grid className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
                <span>
                  {viewMode.charAt(0).toUpperCase() + viewMode.slice(1)} view
                </span>
              </button>
            </label>
          </div>
        </section>

        {/* Sync section */}
        <section className="mb-6 rounded-xl border border-keep-border bg-keep-elevated p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Cloud Sync
          </h2>

          <div className="mb-3">
            <button
              type="button"
              onClick={handleSync}
              disabled={syncStatus === 'syncing'}
              className="w-full flex items-center justify-center gap-2 rounded-md border border-transparent bg-keep-accent px-3 py-2 text-sm font-medium text-keep-accent-fg disabled:opacity-50 transition-colors hover:bg-keep-accent/90"
            >
              {syncStatus === 'syncing' ? (
                <Cloud className="h-4 w-4 animate-spin" />
              ) : syncStatus === 'success' ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : syncStatus === 'error' ? (
                <AlertCircle className="h-4 w-4 text-red-500" />
              ) : (
                <Cloud className="h-4 w-4" />
              )}
              {syncStatus === 'syncing'
                ? 'Syncing…'
                : syncStatus === 'success'
                  ? 'Synced'
                  : syncStatus === 'error'
                    ? 'Sync error'
                    : 'Sync now'}
            </button>
          </div>

          {lastSync && (
            <p className="text-xs text-keep-text-muted">
              Last sync:{' '}
              <span className="font-mono">
                {new Date(lastSync).toLocaleString()}
              </span>
            </p>
          )}

          {!currentUser && (
            <p className="mt-2 text-xs text-keep-text-muted">
              Sign in to enable cloud sync across devices.
            </p>
          )}
        </section>

        {/* Data section */}
        <section className="mb-6 rounded-xl border border-keep-border bg-keep-elevated p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            Data
          </h2>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleExport}
              className="w-full flex items-center justify-center gap-2 rounded-md border border-keep-border bg-transparent px-3 py-2 text-sm text-keep-text transition-colors hover:bg-keep-hover"
            >
              <Download className="h-4 w-4" />
              Export notes
            </button>

            <label className="flex items-center justify-center gap-2 rounded-md border border-keep-border bg-transparent px-3 py-2 text-sm text-keep-text transition-colors hover:bg-keep-hover cursor-pointer">
              <Upload className="h-4 w-4" />
              <span>Import notes</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
            </label>

            {importError && (
              <p className="text-xs text-red-500">{importError}</p>
            )}

            {importSuccess && (
              <p className="text-xs text-green-600">
                Import successful — notes restored.
              </p>
            )}
          </div>
        </section>

        {/* About section */}
        <section className="mb-8 rounded-xl border border-keep-border bg-keep-elevated p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-keep-text-secondary">
            About
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-keep-text-secondary">App version</span>
              <span className="font-mono text-keep-text-muted">1.0.0</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-keep-text-secondary">Local storage</span>
              <span className="font-mono text-keep-text-muted">IndexedDB</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
