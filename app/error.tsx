'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { StudentlyLogo } from '@/components/icons/studently-logo';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error to monitoring service (client-side only, no sensitive data)
    console.error('Application error:', {
      digest: error.digest,
      name: error.name,
      // Do NOT log error.message or error.stack in production
    });
  }, [error]);

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-orange-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 px-4">
      {/* Decorative background elements */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-1/4 -top-1/4 h-[600px] w-[600px] rounded-full bg-gradient-to-br from-orange-200/30 to-amber-100/20 blur-3xl dark:from-orange-900/20 dark:to-amber-900/10" />
        <div className="absolute -bottom-1/4 -right-1/4 h-[500px] w-[500px] rounded-full bg-gradient-to-tl from-blue-200/20 to-purple-100/20 blur-3xl dark:from-blue-900/10 dark:to-purple-900/10" />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-2xl">
        {/* Logo */}
        <Link href="/" className="mb-8 flex items-center gap-3 transition-transform hover:scale-105">
          <StudentlyLogo className="h-10 w-14" />
          <span className="text-2xl font-bold text-foreground">StudentlyAI</span>
        </Link>

        {/* Error icon */}
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/20">
          <svg
            className="h-12 w-12 text-orange-600 dark:text-orange-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        {/* Friendly headline */}
        <h1 className="mb-3 text-2xl font-bold text-foreground sm:text-3xl">
          Oops! Something went wrong
        </h1>

        {/* Subtext */}
        <p className="mb-8 max-w-md text-muted-foreground">
          We encountered an unexpected error while processing your request. 
          Don&apos;t worry, our team has been notified and we&apos;re looking into it.
        </p>

        {/* Error reference (if available) */}
        {error.digest && (
          <div className="mb-6 rounded-lg bg-muted px-4 py-2">
            <p className="text-xs text-muted-foreground">
              Error Reference: <code className="font-mono">{error.digest}</code>
            </p>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
          <button
            onClick={reset}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition-all hover:scale-[1.02] hover:shadow-orange-500/40 active:scale-[0.98]"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Try Again
          </button>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-6 py-3 text-sm font-medium text-foreground shadow-sm transition-all hover:bg-muted active:scale-[0.98]"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
              />
            </svg>
            Go to Dashboard
          </Link>
        </div>

        {/* Help text */}
        <p className="mt-12 text-xs text-muted-foreground/60">
          If this problem persists, please contact support with the error reference above.
        </p>
      </div>
    </div>
  );
}
