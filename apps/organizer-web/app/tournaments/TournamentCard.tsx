// apps/organizer-web/app/tournaments/TournamentCard.tsx
//
// Dark "broadcast dashboard" card for the Tournaments list -- scoped to this
// page only (brackets, roster, and score entry stay on the app's normal light
// surfaces, which read better under courtside sun and for dense forms). One
// calm navy card ground throughout; color carries exactly one signal, the
// tournament's status, on a 4px rail + a small label -- never a different
// tint per card. Format is a plain chip, not a hue: this app has 9 formats,
// well past where categorical color stays distinguishable.
import Link from 'next/link';
import PlayerCountBadge from './PlayerCountBadge';
import CancelTournamentButton from './CancelTournamentButton';
import { isPickleturf } from '../components/venue';

export type TournamentCardStatus = 'overdue' | 'today' | 'upcoming' | 'completed';

const STATUS_META: Record<TournamentCardStatus, { rail: string; text: string; label: string; glyph: string }> = {
  overdue: { rail: 'var(--nc-loss)', text: 'var(--nc-loss)', label: 'OVERDUE', glyph: '●' },
  today: { rail: 'var(--nc-accent)', text: 'var(--nc-accent)', label: 'TODAY', glyph: '●' },
  upcoming: { rail: 'var(--nc-tint-2)', text: 'var(--nc-ink-muted)', label: 'UPCOMING', glyph: '○' },
  completed: { rail: 'var(--nc-gold-bright)', text: 'var(--nc-gold-bright)', label: 'COMPLETED', glyph: '✓' },
};

export type TournamentCardProps = {
  tournamentId: string;
  status: TournamentCardStatus;
  dateLabel: string;
  format: string;
  title: string;
  champion?: string;
  runnerUp?: string;
  venue: string;
  playerCount: number;
  matchesCount?: number;
  ctaHref: string;
  ctaLabel: string;
  cancelAction: () => Promise<void>;
  isCompleted?: boolean;
  // Owner-only; see docs/superpowers/specs/2026-09-04-guest-access-design.md
  canCancel: boolean;
};

export default function TournamentCard({
  tournamentId,
  status,
  dateLabel,
  format,
  title,
  champion,
  runnerUp,
  venue,
  playerCount,
  matchesCount,
  ctaHref,
  ctaLabel,
  cancelAction,
  isCompleted = false,
  canCancel,
}: TournamentCardProps) {
  const meta = STATUS_META[status];
  const isVenuePickleturf = isPickleturf(venue);
  return (
    <div className="nc-lift relative flex rounded-2xl border border-line bg-surface overflow-hidden hover:border-accent/50">
      {status === 'today' && (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-30 blur-2xl"
          style={{ background: 'radial-gradient(circle, var(--nc-accent), transparent 70%)' }}
        />
      )}
      <div className="w-1 flex-shrink-0" style={{ background: meta.rail }} />
      <div className="flex-1 min-w-0 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] whitespace-nowrap" style={{ color: meta.text }}>
            {status === 'today' ? <span className="nc-live-dot" aria-hidden /> : meta.glyph} {meta.label} · {dateLabel}
          </span>
          <span
            className="text-[11px] font-semibold rounded-md px-2 py-1 whitespace-nowrap text-ink bg-surface-2 border border-line"
          >
            {format}
          </span>
        </div>

        <div className="font-heading font-bold text-2xl leading-tight text-ink mb-2.5">{title}</div>

        {champion && (
          <>
            <div className="h-px w-10 mb-2.5" style={{ background: 'linear-gradient(to right, var(--nc-accent), transparent)' }} />
            <div className="text-sm font-bold mb-0.5" aria-label="Champion">
              🥇 <span className="nc-gold-sheen">{champion}</span>
            </div>
            {runnerUp && (
              <div className="text-sm mb-2.5" style={{ color: 'var(--nc-ink-muted)' }} aria-label="Runner-up">
                🥈 {runnerUp}
              </div>
            )}
          </>
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 my-3">
          <div>
            <div className="text-[11px] font-semibold text-ink-muted">VENUE</div>
            <div className="text-sm font-semibold">{venue}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-ink-muted">PLAYERS</div>
            <div className="text-sm font-semibold flex items-center gap-1.5">
              {playerCount}
              <PlayerCountBadge tournamentId={tournamentId} playerCount={playerCount} hideCount />
            </div>
          </div>
          {matchesCount !== undefined && (
            <div>
              <div className="text-[11px] font-semibold text-ink-muted">MATCHES</div>
              <div className="text-sm font-semibold">{matchesCount}</div>
            </div>
          )}
          {isVenuePickleturf && (
            // eslint-disable-next-line @next/next/no-img-element -- static brand mark, not content that needs Next/Image optimization
            <img
              src="/pickleturf-mark.png"
              alt="Pickleturf"
              className="ml-auto h-14 sm:h-20 w-auto flex-shrink-0 block"
              style={{ opacity: 0.95 }}
            />
          )}
        </div>

        <div className="flex items-center justify-between mt-1">
          <Link href={ctaHref} className="inline-flex items-center h-10 px-4 rounded-xl bg-accent text-on-accent text-sm font-bold hover:bg-accent-hover transition-colors">
            {ctaLabel} →
          </Link>
          {canCancel && (
            <CancelTournamentButton tournamentName={title} cancelAction={cancelAction} isCompleted={isCompleted} />
          )}
        </div>
      </div>
    </div>
  );
}
