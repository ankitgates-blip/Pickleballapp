// apps/organizer-web/app/components/OrganizerShell.tsx
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { signOut } from '@/app/login/actions';
import { LogOut, Settings } from 'lucide-react';
import SaveButton from './SaveButton';
import ThemeToggle from './ThemeToggle';

function PersonIcon({ active }: { active?: boolean }) {
  if (active) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="4" width="18" height="16" rx="4" fill="currentColor" />
        <circle cx="12" cy="10.25" r="2.75" fill="var(--nc-nav)" />
        <path d="M6.75 17c0-2.21 2.35-3.5 5.25-3.5s5.25 1.29 5.25 3.5" stroke="var(--nc-nav)" strokeWidth={2} strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="4" width="18" height="16" rx="4" stroke="currentColor" strokeWidth={2} />
      <circle cx="12" cy="10.25" r="2.75" fill="currentColor" />
      <path d="M6.75 17c0-2.21 2.35-3.5 5.25-3.5s5.25 1.29 5.25 3.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

/** Distinct ranked-bars glyph — deliberately not trophy-shaped, unlike TrophyIcon. */
function LeaderboardIcon({ active }: { active?: boolean }) {
  if (active) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="4" y="13" width="4" height="7" rx="1" fill="currentColor" />
        <rect x="10" y="9" width="4" height="11" rx="1" fill="currentColor" />
        <rect x="16" y="5" width="4" height="15" rx="1" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="13" width="4" height="7" rx="1" stroke="currentColor" strokeWidth={2} />
      <rect x="10" y="9" width="4" height="11" rx="1" stroke="currentColor" strokeWidth={2} />
      <rect x="16" y="5" width="4" height="15" rx="1" stroke="currentColor" strokeWidth={2} />
    </svg>
  );
}

function TrophyIcon({ active }: { active?: boolean }) {
  if (active) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" />
        <path d="M7 5.25H4.25a2.75 2.75 0 0 0 2.75 4.5" fill="currentColor" />
        <path d="M17 5.25h2.75a2.75 2.75 0 0 1-2.75 4.5" fill="currentColor" />
        <path d="M12 13.25v3" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        <path d="M8.5 20h7" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        <path d="M9.5 20v-1.5a2.5 2.5 0 0 1 5 0V20" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" />
      <path d="M7 5.25H4.25a2.75 2.75 0 0 0 2.75 4.5" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M17 5.25h2.75a2.75 2.75 0 0 1-2.75 4.5" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M12 13.25v3" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M8.5 20h7" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M9.5 20v-1.5a2.5 2.5 0 0 1 5 0V20" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LeaguesIcon({ active }: { active?: boolean }) {
  if (active) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="currentColor" />
        <path d="M3.5 9.5h17" stroke="var(--nc-nav)" strokeWidth={2} />
        <path d="M8 3v4M16 3v4" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth={2} />
      <path d="M3.5 9.5h17" stroke="currentColor" strokeWidth={2} />
      <path d="M8 3v4M16 3v4" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

export default function OrganizerShell({
  children,
  organizerName,
  role,
  contextStrip,
  containerWidth = 'default',
}: {
  children: React.ReactNode;
  organizerName?: string;
  role: 'owner' | 'guest';
  contextStrip?: { title: string; dateLabel: string; venueName: string };
  containerWidth?: 'default' | 'wide';
}) {
  const pathname = usePathname();
  const isLeaguesActive = pathname.startsWith('/tournaments') || pathname.startsWith('/auctions');
  const isPlayerProfileActive = pathname.startsWith('/people');
  const isLocationsActive = pathname.startsWith('/locations');
  const isPlayerOfTheMonthActive = pathname.startsWith('/player-of-the-month');
  // Drives the header wordmark, the context strip, and `main` together so the three
  // stay left-edge-aligned at every width -- previously only `main` widened for
  // containerWidth="wide", leaving the header wordmark stuck at max-w-3xl and visibly
  // misaligned from the wider content column beneath it on People/Tournaments.
  const containerMaxWidthClass = containerWidth === 'wide' ? 'max-w-5xl' : 'max-w-3xl';

  return (
    <div className="relative isolate min-h-screen flex flex-col">
      <div className="nc-atmosphere" aria-hidden />
      <header className="sticky top-0 z-20 bg-background/90 backdrop-blur border-b border-line text-ink">
        <div className={`mx-auto px-4 h-16 flex items-center justify-between gap-3 ${containerMaxWidthClass}`}>
          <Link href="/tournaments" className="group flex items-center gap-2.5 min-w-0">
            <Image
              src="/logo.png"
              alt=""
              width={36}
              height={36}
              className="rounded-full ring-2 ring-accent object-cover shrink-0 transition-transform duration-500 group-hover:rotate-[360deg]"
            />
            <span className="font-heading font-extrabold text-2xl tracking-wide leading-none whitespace-nowrap">
              PICKLE<span className="text-accent">RALLY</span>
              <span className="ml-1.5 text-sm font-bold text-ink-muted tracking-[0.2em]">DXB</span>
            </span>
          </Link>
          {organizerName && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-ink-muted hidden sm:inline mr-1">Hi, {organizerName}</span>
              <ThemeToggle />
              {role === 'owner' && (
                <Link
                  href="/settings"
                  aria-label="Settings"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted hover:text-ink hover:border-accent/60 transition-colors"
                >
                  <Settings aria-hidden size={18} />
                </Link>
              )}
              {/* Owners sign out from Settings; guests can't open Settings, so they keep
                  a compact icon button here. */}
              {role !== 'owner' && (
                <form action={signOut}>
                  <SaveButton
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted hover:text-ink hover:border-accent/60 transition-colors disabled:opacity-50"
                    pendingLabel="…"
                    ariaLabel="Sign out"
                  >
                    <LogOut aria-hidden size={18} />
                  </SaveButton>
                </form>
              )}
            </div>
          )}
        </div>
        <div
          aria-hidden
          className="absolute inset-x-0 -bottom-px h-px"
          style={{ background: 'linear-gradient(90deg, transparent, color-mix(in srgb, var(--nc-accent) 55%, transparent), transparent)' }}
        />
      </header>
      {contextStrip && (
        <div className={`w-full mx-auto px-4 pt-4 ${containerMaxWidthClass}`}>
          <div className="flex items-center gap-2 text-xs font-bold tracking-[0.12em] uppercase text-accent">
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
            <span className="truncate">{contextStrip.dateLabel} · {contextStrip.venueName}</span>
          </div>
          <div className="font-heading font-bold text-2xl uppercase text-ink truncate mt-1">
            {contextStrip.title}
          </div>
        </div>
      )}
      <main
        className={`flex-1 w-full mx-auto px-4 pb-24 ${containerMaxWidthClass} ${contextStrip ? 'pt-5' : 'pt-6'}`}
      >
        {children}
      </main>
      <nav
        className="fixed bottom-0 left-0 right-0 flex text-ink bg-nav border-t border-line z-20"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <Link
          href="/tournaments"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isLeaguesActive ? 'border-t-accent text-accent' : 'border-t-transparent text-ink-muted hover:text-ink'
          }`}
        >
          <LeaguesIcon active={isLeaguesActive} />
          Leagues
        </Link>
        <Link
          href="/people"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isPlayerProfileActive ? 'border-t-accent text-accent' : 'border-t-transparent text-ink-muted hover:text-ink'
          }`}
        >
          <PersonIcon active={isPlayerProfileActive} />
          Players
        </Link>
        <Link href="/tournaments/new" className="relative flex-1 flex flex-col items-center">
          <span className="nc-breathe absolute -top-[18px] flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-accent border-4 border-background transition-transform hover:scale-105 hover:rotate-90 duration-300">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--nc-on-accent)" strokeWidth={3} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span className="mt-9 text-[10px] font-bold text-ink-muted">New</span>
        </Link>
        <Link
          href="/player-of-the-month"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isPlayerOfTheMonthActive ? 'border-t-accent text-accent' : 'border-t-transparent text-ink-muted hover:text-ink'
          }`}
        >
          <TrophyIcon active={isPlayerOfTheMonthActive} />
          Awards
        </Link>
        <Link
          href="/locations"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isLocationsActive ? 'border-t-accent text-accent' : 'border-t-transparent text-ink-muted hover:text-ink'
          }`}
        >
          <LeaderboardIcon active={isLocationsActive} />
          Leaderboard
        </Link>
      </nav>
    </div>
  );
}
