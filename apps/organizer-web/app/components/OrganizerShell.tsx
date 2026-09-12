// apps/organizer-web/app/components/OrganizerShell.tsx
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { signOut } from '@/app/login/actions';
import SaveButton from './SaveButton';

function PersonIcon({ active }: { active?: boolean }) {
  if (active) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="4" width="18" height="16" rx="4" fill="currentColor" />
        <circle cx="12" cy="10.25" r="2.75" fill="#0c1830" />
        <path d="M6.75 17c0-2.21 2.35-3.5 5.25-3.5s5.25 1.29 5.25 3.5" stroke="#0c1830" strokeWidth={2} strokeLinecap="round" />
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
        <path d="M3.5 9.5h17" stroke="#0c1830" strokeWidth={2} />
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
  const isLeaguesActive = pathname.startsWith('/tournaments');
  const isPlayerProfileActive = pathname.startsWith('/people');
  const isLocationsActive = pathname.startsWith('/locations');
  const isPlayerOfTheMonthActive = pathname.startsWith('/player-of-the-month');
  // Drives the header wordmark, the context strip, and `main` together so the three
  // stay left-edge-aligned at every width -- previously only `main` widened for
  // containerWidth="wide", leaving the header wordmark stuck at max-w-3xl and visibly
  // misaligned from the wider content column beneath it on People/Tournaments.
  const containerMaxWidthClass = containerWidth === 'wide' ? 'max-w-5xl' : 'max-w-3xl';

  return (
    <div className="min-h-screen flex flex-col">
      <div className="relative">
        <header
          className="relative overflow-hidden text-white shadow-lg"
          style={{
            // Near-vertical wash (was a 120deg diagonal) -- the real skyline photo below
            // sits at the bottom of the frame, so a diagonal gradient would darken one
            // side of it unevenly. Darkest at the bottom (where the header meets the
            // page and the skyline's busiest silhouette detail is), lightest at the top
            // "sky" strip so a hint of the photo's own dusk color shows through behind
            // the wordmark.
            backgroundImage:
              "linear-gradient(105deg, rgba(28,53,96,0.4), rgba(22,41,78,0.62) 55%, rgba(12,24,48,0.9)), url('/header-dxb-skyline.webp')",
            // 'center center' (was 'center bottom'): the current skyline photo has the
            // buildings centered with open water below them, not sitting flush at the
            // photo's own bottom edge like the previous asset -- bottom-anchoring this
            // one would crop in mostly water instead of the skyline.
            backgroundSize: 'cover',
            backgroundPosition: 'center center',
          }}
        >
          {/* Top-left, in normal block flow -- the circular logo overlaps only the
              header's bottom portion (it straddles the header/page seam at top-[196px]),
              so top-aligned text here never competes with it the way center-aligned text
              would; no left gutter needed. */}
          <div className={`relative mx-auto px-4 pt-4 pb-2 min-h-[196px] ${containerMaxWidthClass}`}>
            <div className="inline-block">
              <span
                className="font-heading italic text-2xl sm:text-4xl leading-tight whitespace-nowrap"
                style={{
                  letterSpacing: '0.01em',
                  color: '#f8fafc',
                  // Three layers doing three separate jobs: a tight dark shadow for edge
                  // crispness, a soft dark shadow for contrast against the variable-
                  // brightness photo behind it, and a gold glow for presence/richness --
                  // white text reads cleanly against any part of the photo, with the
                  // glow (plus the underline bar below) still carrying the gold brand
                  // accent.
                  textShadow:
                    '0 1px 3px rgba(0,0,0,0.8), 0 2px 10px rgba(0,0,0,0.55), 0 0 14px rgba(214,175,54,0.5)',
                }}
              >
                PICKLERALLY DXB
              </span>
              <div className="flex items-center gap-1.5 mt-2">
                <div
                  className="h-[3px] rounded-full"
                  style={{ width: '56px', background: 'linear-gradient(90deg, #d6af36, #fde68a 60%, transparent)' }}
                />
                <div className="w-[7px] h-[7px] rounded-full" style={{ background: '#d9e021' }} />
              </div>
            </div>
          </div>
          {/* Paddle-impact accent: a contained, edge-bleeding photo cutout (background
              already removed, color-graded to the header's dusk palette) rather than a
              second full hero image -- bottom-right, low enough to clear the sign-out
              row. The wordmark now lives top-left, so this has the whole lower-right
              quadrant to be a real, visible accent rather than a small corner detail.
              A soft gold glow behind it echoes the wordmark's own glow instead of a
              literal cast shadow, since there's no ground plane at this part of the
              photo for a shadow to fall on. */}
          <div
            aria-hidden
            className="absolute pointer-events-none w-28 sm:w-[145px]"
            style={{ right: '-10px', bottom: '-10px' }}
          >
            <div
              className="absolute inset-0"
              style={{
                background: 'radial-gradient(circle at 55% 45%, rgba(214,175,54,0.5), transparent 65%)',
                filter: 'blur(8px)',
              }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- decorative accent, not
                a content image; avoids next/image's mandatory intrinsic width/height for
                a purely aesthetic overlay. */}
            <img src="/header-paddle-action.webp" alt="" className="relative w-full h-auto" />
          </div>
          {organizerName && (
            <div className="absolute top-3 right-4 flex items-center gap-3">
              {role === 'owner' && (
                <Link
                  href="/settings"
                  className="text-sm font-semibold bg-navy-mid/60 hover:bg-navy-mid transition-colors px-3 py-1.5 rounded-full backdrop-blur-sm"
                >
                  Settings
                </Link>
              )}
              <span className="text-sm text-[#dbe4f5] hidden sm:inline">
                Hi, {organizerName}
              </span>
              <form action={signOut}>
                <SaveButton
                  className="text-sm font-semibold bg-navy-mid/60 hover:bg-navy-mid transition-colors px-3 py-1.5 rounded-full backdrop-blur-sm disabled:opacity-50"
                  pendingLabel="Signing out…"
                >
                  Sign out
                </SaveButton>
              </form>
            </div>
          )}
        </header>
        <Link href="/tournaments" className="absolute z-10 left-[30px] top-[196px] -translate-y-1/2">
          <Image
            src="/logo.png"
            alt="PicklerAlly DXB"
            width={140}
            height={140}
            className="rounded-full border-[5px] border-white shadow-xl object-cover"
          />
        </Link>
      </div>
      {/* Sits in normal document flow, directly below the header+logo block -- NOT
          absolutely positioned over the header. An earlier version centered this on
          the logo's own `top-[196px] -translate-y-1/2` seam-straddling anchor, which
          is correct for a circular photo (half "inside" the header, half over the
          page) but wrong for text: half the box landed below the header. Placing it
          here keeps it entirely below the header, in the same dead-space band the
          logo only partially fills (the logo's right edge sits at left-[30px]+140px =
          170px, so `ml-[170px]` clears it with a small gap -- margin, not padding,
          so it doesn't eat into the `max-w-[190px]` budget meant for the text). Text
          uses the light page-ink tokens, matching the page background -- this used
          to be dark navy text for a light page background; both were flipped together
          when the page itself became navy (see globals.css/ui.ts's --color-page-ink).
          `lg:ml-10`: past the `lg` breakpoint this wrapper's own `mx-auto` centering
          has already inset its left edge by more than 170px minus the margin (at
          least 128px at exactly 1024px wide, growing from there), so the full
          170px margin is no longer needed to clear the logo (which stays pinned near
          the true viewport edge regardless of this wrapper's width) -- a smaller
          fixed margin keeps the text closer to the logo on wide screens instead of
          drifting further right as the centered column grows. */}
      {contextStrip && (
        <div className={`w-full mx-auto px-4 pt-2 ${containerMaxWidthClass}`}>
          <div className="ml-[170px] lg:ml-10 max-w-[190px] sm:max-w-sm">
            <div className="font-heading font-bold text-sm sm:text-base text-page-ink truncate">
              {contextStrip.title}
            </div>
            <div className="text-xs text-page-ink-muted truncate">
              {contextStrip.dateLabel} · 📍 {contextStrip.venueName}
            </div>
          </div>
        </div>
      )}
      {/* pt-20 exists purely to clear the circular logo, which overhangs `main` by
          70px below the header (half its 140px height, centered on the header/page
          seam). When contextStrip is present, that in-flow block (pt-2 + ~2 lines,
          ~44px tall) already covers most of that 70px clearance on its own, so main
          only needs a smaller top padding to finish the job -- pt-20 unconditionally
          here would double up on space the strip already spent, pushing content
          ~44px lower than before this feature existed. pt-8 (32px) + the strip's own
          ~44px lands main's content at the same ~276px from the top of the page as
          the original bare pt-20 did. */}
      <main
        className={`flex-1 w-full mx-auto px-4 pb-24 ${containerMaxWidthClass} ${contextStrip ? 'pt-8' : 'pt-20'}`}
      >
        {children}
      </main>
      <nav
        className="fixed bottom-0 left-0 right-0 flex text-white shadow-[0_-4px_12px_rgba(0,0,0,0.15)] z-20"
        style={{
          backgroundImage: 'linear-gradient(120deg, #0c1830, #16294e 55%, #1c3560)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <Link
          href="/tournaments"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isLeaguesActive ? 'border-t-gold-highlight text-gold-highlight' : 'border-t-transparent text-[#b9c4dd]'
          }`}
        >
          <LeaguesIcon active={isLeaguesActive} />
          Leagues
        </Link>
        <Link
          href="/people"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isPlayerProfileActive ? 'border-t-gold-highlight text-gold-highlight' : 'border-t-transparent text-[#b9c4dd]'
          }`}
        >
          <PersonIcon active={isPlayerProfileActive} />
          Players
        </Link>
        <Link href="/tournaments/new" className="relative flex-1 flex flex-col items-center">
          <span className="absolute -top-[18px] flex h-[52px] w-[52px] items-center justify-center rounded-full bg-brand-orange border-[3px] border-white shadow-lg">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0c1830" strokeWidth={3} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span className="mt-9 text-[10px] font-extrabold text-white">New</span>
        </Link>
        <Link
          href="/player-of-the-month"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isPlayerOfTheMonthActive ? 'border-t-gold-highlight text-gold-highlight' : 'border-t-transparent text-[#b9c4dd]'
          }`}
        >
          <TrophyIcon active={isPlayerOfTheMonthActive} />
          Awards
        </Link>
        <Link
          href="/locations"
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold border-t-[3px] transition-colors ${
            isLocationsActive ? 'border-t-gold-highlight text-gold-highlight' : 'border-t-transparent text-[#b9c4dd]'
          }`}
        >
          <LeaderboardIcon active={isLocationsActive} />
          Leaderboard
        </Link>
      </nav>
    </div>
  );
}
