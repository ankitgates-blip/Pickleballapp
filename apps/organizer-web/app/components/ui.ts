// Night Court design tokens as reusable class strings (2026-12 redesign).
// Dark raised surfaces, hairline borders, one lime accent for the action that matters.

export const cardClass = 'bg-surface rounded-2xl border border-line p-6';

// For cards whose entire purpose is a single action the organizer needs to take
// (generate/skip a round, add a match) -- outlined in the lime accent so it stands
// apart from the plain read-only cards (match lists, standings) around it.
export const actionCardClass =
  'bg-surface rounded-2xl border-2 border-accent/70 shadow-[0_0_0_4px_rgba(212,255,58,0.06)] p-6';

export const vibrantCardClass =
  'bg-surface rounded-2xl p-4 border border-line relative overflow-hidden';

export const inputClass =
  'w-full rounded-xl border border-line bg-surface-2 text-ink placeholder:text-ink-muted/70 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent';

export const primaryButtonClass =
  'inline-flex items-center justify-center rounded-xl bg-accent hover:bg-accent-hover text-on-accent font-bold px-5 py-3 text-sm transition-all hover:shadow-[0_8px_24px_-10px_var(--nc-accent)] active:scale-[0.97] disabled:opacity-50';

// The main call to action on a card (generate a round, create a league) -- solid lime.
export const accentButtonClass =
  'inline-flex items-center justify-center rounded-xl bg-accent hover:bg-accent-hover text-on-accent font-bold px-5 py-3 text-sm transition-all hover:shadow-[0_8px_24px_-10px_var(--nc-accent)] active:scale-[0.97] disabled:opacity-50';

export const outlineButtonClass =
  'inline-flex items-center justify-center rounded-xl bg-surface hover:bg-navy-tint text-ink font-bold px-5 py-3 text-sm border border-line transition-all active:scale-[0.97]';

export const linkClass = 'text-accent font-semibold hover:text-accent-hover hover:underline';

export const pillClass =
  'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold';

export const playerCardClass =
  'nc-lift aspect-square bg-surface rounded-2xl border border-line hover:border-accent/70 flex flex-col items-center justify-center gap-2.5 p-4 text-center';

// Page-level h1 -- sits directly on the page background.
export const headingClass = 'font-heading font-bold text-ink';

// A lime, tracked-caps section label with a small live-dot -- for a sub-section
// inside a page (e.g. "Player of the Month") that deserves more weight than a flat
// gray label without competing with the page's own h1/h2 hierarchy.
export const sectionKickerClass =
  'inline-flex items-center gap-2 text-xs font-bold text-accent uppercase tracking-[0.14em] mb-3';
