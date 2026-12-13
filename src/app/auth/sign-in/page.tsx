'use client';

import React, { useState } from 'react';
import { signIn } from '@/lib/remote/supabase/auth';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils/cn';

export default function SignInPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const { error: err } = await signIn(email, password);
      if (err) {
        setError(err);
        return;
      }
      router.push('/');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-keep-bg px-4">
      <div className="w-full max-w-[400px] rounded-xl border border-keep-border bg-keep-elevated p-6">
        <h2 className="mb-6 text-center text-base font-medium text-keep-text">
          Sign in to Keep
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 text-xs font-medium text-keep-text-secondary">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-keep-border bg-transparent px-3 py-2 text-sm text-keep-text focus:border-keep-text focus:outline-none"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block mb-1 text-xs font-medium text-keep-text-secondary">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-keep-border bg-transparent px-3 py-2 text-sm text-keep-text focus:border-keep-text focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-md border border-transparent bg-keep-accent px-3 py-2 text-sm font-medium text-keep-accent-fg disabled:opacity-50 transition-colors hover:bg-keep-accent/90"
          >
            {isLoading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-keep-text-secondary">
          Don&apos;t have an account?{' '}
          <a
            href="/auth/sign-up"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Sign up
          </a>
        </p>
      </div>
    </div>
  );
}
