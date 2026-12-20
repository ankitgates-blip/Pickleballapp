'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Re-fetches the server-rendered page on a short interval while the auction is live,
// so owners watching on their phones see each bid and sale without reloading. Pauses
// while the tab is hidden to save their battery and data.
export default function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
