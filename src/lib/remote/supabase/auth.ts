'use client';

import { getSupabaseClient } from '@/lib/remote/supabase/client';
import type { User } from '@supabase/supabase-js';

export type AuthUser = {
  id: string;
  email: string | null;
};

/**
 * Sign up a new user with email and password.
 */
export async function signUp(email: string, password: string): Promise<{
  user: AuthUser | null;
  error: string | null;
}> {
  const { data, error } = await getSupabaseClient().auth.signUp({ email, password });
  if (error) return { user: null, error: error.message };
  if (!data.user) return { user: null, error: 'No user returned.' };
  return {
    user: { id: data.user.id, email: data.user.email ?? null },
    error: null,
  };
}

/**
 * Sign in an existing user with email and password.
 */
export async function signIn(email: string, password: string): Promise<{
  user: AuthUser | null;
  error: string | null;
}> {
  const { data, error } = await getSupabaseClient().auth.signInWithPassword({
    email,
    password,
  });
  if (error) return { user: null, error: error.message };
  if (!data.user) return { user: null, error: 'No user returned.' };
  return {
    user: { id: data.user.id, email: data.user.email ?? null },
    error: null,
  };
}

/**
 * Sign out the current user.
 */
export async function signOut(): Promise<{ error: string | null }> {
  const { error } = await getSupabaseClient().auth.signOut();
  if (error) return { error: error.message };
  return { error: null };
}

/**
 * Get the current authenticated user, if any.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { data } = await getSupabaseClient().auth.getUser();
  if (!data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

/**
 * Subscribe to auth state changes.
 */
export type AuthStateChange = 'SIGNED_IN' | 'SIGNED_OUT' | 'TOKEN_REFRESHED';

export function onAuthStateChange(
  callback: (user: AuthUser | null) => void
): () => void {
  const { data } = getSupabaseClient().auth.onAuthStateChange(
    async (_event, session) => {
      if (!session?.user) {
        callback(null);
        return;
      }
      callback({ id: session.user.id, email: session.user.email ?? null });
    }
  );
  return () => {
    data.subscription.unsubscribe();
  };
}

export type { User };
