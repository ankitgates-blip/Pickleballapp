// apps/organizer-web/app/login/page.tsx
import Image from 'next/image';
import { cardClass } from '@/app/components/ui';
import GoogleSignInButton from './GoogleSignInButton';
import AlertBanner from '@/app/components/AlertBanner';
import { Trophy, Zap, Share2 } from 'lucide-react';
import CourtRally, { BallDefs, BallGlyph } from '@/app/components/art/CourtRally';

const FEATURES = [
  { label: 'Live scores', Icon: Zap },
  { label: 'Player stats & awards', Icon: Trophy },
  { label: 'WhatsApp sharing', Icon: Share2 },
];

// Background balls, positioned in percentages so they spread on any screen.
const FLOATING_BALLS = [
  { x: '8%', y: '14%', r: 10, delay: '0s', tilt: -10, opacity: 0.55 },
  { x: '88%', y: '22%', r: 7, delay: '1.2s', tilt: 15, opacity: 0.4 },
  { x: '14%', y: '78%', r: 6, delay: '2.1s', tilt: 5, opacity: 0.35 },
  { x: '84%', y: '82%', r: 12, delay: '0.6s', tilt: -20, opacity: 0.45 },
  { x: '52%', y: '6%', r: 5, delay: '3s', tilt: 0, opacity: 0.3 },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="relative isolate min-h-screen overflow-hidden flex items-center justify-center bg-background px-4 py-10">
      <div className="nc-atmosphere" aria-hidden />
      <div
        aria-hidden
        className="absolute -top-24 -right-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle at 35% 35%, var(--nc-accent), transparent 70%)' }}
      />
      <div
        aria-hidden
        className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #38bdf8, transparent 70%)' }}
      />
      {/* Drifting balls in the background */}
      <svg aria-hidden className="absolute inset-0 h-full w-full -z-0 opacity-60" preserveAspectRatio="none">
        <defs>
          <BallDefs />
        </defs>
        {FLOATING_BALLS.map((b, i) => (
          <svg key={i} x={b.x} y={b.y} overflow="visible">
            <g className="nc-float" style={{ animationDelay: b.delay, ['--nc-tilt' as string]: `${b.tilt}deg` }} opacity={b.opacity}>
              <BallGlyph r={b.r} />
            </g>
          </svg>
        ))}
      </svg>

      <div className="relative w-full max-w-md space-y-6">
        <div className="text-center nc-rise">
          <div className="mx-auto mb-2 flex items-center justify-center gap-3">
            <Image src="/logo.png" alt="PickleRally DXB" width={44} height={44} className="rounded-full ring-2 ring-accent object-cover" />
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
              <span className="nc-live-dot" aria-hidden />
              Dubai league app
            </span>
          </div>
          <CourtRally className="mx-auto -mt-2 w-full max-w-[340px]" />
          <h1 className="-mt-3 font-heading font-extrabold text-6xl leading-none tracking-wide text-ink">
            PICKLE<span className="text-accent">RALLY</span>
            <span className="block text-base font-bold text-ink-muted tracking-[0.3em] mt-2">DXB</span>
          </h1>
          <p className="font-heading text-xl text-accent mt-3 uppercase tracking-wide">Premier Dubai Pickleball League App</p>
          <p className="text-ink-muted text-sm mt-1 font-medium">Run your leagues, not a spreadsheet.</p>
        </div>

        <ul className="nc-stagger grid grid-cols-3 gap-2 text-center">
          {FEATURES.map((f) => (
            <li key={f.label} className="rounded-2xl border border-line bg-surface/80 backdrop-blur px-2 py-3">
              <span className="mx-auto mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <f.Icon size={18} aria-hidden />
              </span>
              <span className="block text-xs font-bold text-ink leading-tight">{f.label}</span>
            </li>
          ))}
        </ul>

        {error && (
          <AlertBanner tone="error">
            {error}
          </AlertBanner>
        )}

        <div className={`${cardClass} nc-rise nc-sweep`} style={{ animationDelay: '0.3s' }}>
          <div className="relative z-10">
            <GoogleSignInButton />
          </div>
        </div>
      </div>
    </main>
  );
}
