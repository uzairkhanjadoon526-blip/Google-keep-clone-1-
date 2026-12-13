'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/remote/supabase/client';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    getSupabaseClient().auth.getSession().then(({ data, error }) => {
      if (error || !data.session) {
        router.push('/auth/sign-in');
        return;
      }
      router.push('/');
    });
  }, [router]);

  return null;
}
