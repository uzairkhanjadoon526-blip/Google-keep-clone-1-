'use client';

import React, { useEffect, useState } from 'react';
import { Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { NotesWorkspace } from '@/features/notes/NotesWorkspace';
import { getCurrentUser, onAuthStateChange } from '@/lib/remote/supabase/auth';
import { setCurrentUserId } from '@/lib/db/dexie';

export default function NotesPage() {
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      const currentUser = await getCurrentUser();
      if (mounted) {
        setUser(currentUser);
        if (currentUser) {
          setCurrentUserId(currentUser.id);
        }
        setIsLoading(false);
      }
    };

    initAuth();

    const unsubscribe = onAuthStateChange((currentUser) => {
      if (!mounted) return;
      setUser(currentUser);
      if (currentUser) {
        setCurrentUserId(currentUser.id);
        router.push('/');
      } else {
        setCurrentUserId('local');
        router.push('/auth/sign-in');
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [router]);

  if (isLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-keep-bg">
        <div className="text-sm text-keep-text-muted">Signing in…</div>
      </div>
    );
  }

  if (!user) {
    return null; // Auth handler will redirect via onAuthStateChange
  }

  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-keep-text-muted">Loading notes…</div>}>
      <NotesWorkspace />
    </Suspense>
  );
}
