'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

export const THEME_COOKIE = 'theme';
export type Theme = 'night' | 'daylight';

// Switches between the dark Night Court theme and the high-contrast Daylight theme
// for outdoor courts. The choice lives in a cookie so the server renders the right
// theme on the next page load with no flash.
const THEME_EVENT = 'themechange';

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

// Reads the theme the server already rendered onto <html>, so the icon is right
// after hydration without a mismatch.
function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'daylight' ? 'daylight' : 'night';
}

export default function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => 'night');

  const toggle = () => {
    const next: Theme = theme === 'daylight' ? 'night' : 'daylight';
    if (next === 'daylight') document.documentElement.dataset.theme = 'daylight';
    else delete document.documentElement.dataset.theme;
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const isDaylight = theme === 'daylight';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDaylight ? 'Switch to night mode' : 'Switch to daylight mode'}
      title={isDaylight ? 'Night mode' : 'Daylight mode'}
      className={
        className ??
        'flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted hover:text-ink hover:border-accent/60 transition-colors'
      }
    >
      {isDaylight ? <Moon aria-hidden size={18} /> : <Sun aria-hidden size={18} />}
    </button>
  );
}
