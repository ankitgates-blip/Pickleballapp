'use client';

import { useEffect } from 'react';
import { headingClass, primaryButtonClass } from '@/app/components/ui';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <h1 className={`text-xl ${headingClass}`}>Something went wrong</h1>
      <p className="text-sm text-page-ink-muted max-w-sm">{error.message || 'An unexpected error occurred.'}</p>
      <button type="button" onClick={reset} className={primaryButtonClass}>
        Try again
      </button>
    </div>
  );
}
