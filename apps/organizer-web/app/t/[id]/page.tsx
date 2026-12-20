// apps/organizer-web/app/t/[id]/page.tsx
import { CalendarPlus, Clock, MapPin } from 'lucide-react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { googleCalendarUrl, venueMapUrl } from '@/lib/tournament/calendar';
import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/server';
import { computeStandings } from '@/lib/tournament/standings';
import { timeslotLabel } from '@/lib/tournament/timeslots';
import { isRosterFull, slotsRemaining } from '@/lib/tournament/capacity';
import { isLadderFormat } from '@/lib/tournament/formats';
import { courtLabel } from '@/lib/tournament/courts';
import JoinLeagueForm from './JoinLeagueForm';
import LeagueRsvpList from './LeagueRsvpList';
import type { MatchResult } from '@/lib/types';
import { cardClass, headingClass } from '@/app/components/ui';
import AlertBanner from '@/app/components/AlertBanner';
import StandingsTable from '@/app/components/StandingsTable';

const STAGE_LABELS: Record<string, string> = {
  league: 'League',
  semifinal: 'Semifinal',
  final: 'Final',
};

// Rich link preview when the join link is shared on WhatsApp; the image itself comes
// from opengraph-image.tsx next to this page.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: t } = await supabase
    .from('tournaments')
    .select('name, date, timeslot, venues(name)')
    .eq('id', id)
    .single();
  if (!t) return { title: 'League not found · PickleRally DXB' };
  const venue = t.venues as { name: string } | { name: string }[] | null;
  const venueName = Array.isArray(venue) ? (venue[0]?.name ?? '') : (venue?.name ?? '');
  const description = `${t.date} · ${venueName} · ${timeslotLabel(t.timeslot)}. Tap to join, see who's playing and follow live scores.`;
  return {
    title: `${t.name} · PickleRally DXB`,
    description,
    openGraph: { title: t.name, description, type: 'website', siteName: 'PickleRally DXB' },
    twitter: { card: 'summary_large_image', title: t.name, description },
  };
}

export default async function PublicTournamentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // These reads are independent, so they go out in one parallel batch
  // instead of one round trip after another.
  const [{ data: tournament }, { data: teams }, { data: players }, { data: matches }] = await Promise.all([
    supabase
      .from('tournaments')
      .select('name, date, format, timeslot, max_players, completed_at, organizer_id, venues(name)')
      .eq('id', id)
      .single(),
    supabase
      .from('teams')
      .select('id, player_1_id, player_2_id')
      .eq('tournament_id', id),
    supabase
      .from('players')
      .select('id, name, person_id')
      .eq('tournament_id', id)
      .order('created_at', { ascending: true }),
    supabase
      .from('matches')
      .select('id, round, stage, team_a_id, team_b_id, score_a, score_b, status, court')
      .eq('tournament_id', id)
      .order('round', { ascending: true })
      // See bracket/page.tsx for why created_at is not a usable tiebreaker here (every
      // match in a round shares one batch-insert timestamp) -- court is stable across
      // scoring and doesn't reorder a match after its score is saved.
      .order('court', { ascending: true })
      .order('id', { ascending: true }),
  ]);

  if (!tournament) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-page-ink-muted">League not found.</p>
      </main>
    );
  }

  const playerById = new Map((players ?? []).map((p) => [p.id, p.name]));
  const teamById = new Map(
    (teams ?? []).map((t) => [
      t.id,
      `${playerById.get(t.player_1_id)} / ${playerById.get(t.player_2_id)}`,
    ])
  );

  const venue = tournament.venues as { name: string } | { name: string }[] | null;
  const venueName = Array.isArray(venue) ? (venue[0]?.name ?? 'Pickleturf') : (venue?.name ?? 'Pickleturf');

  const isLeaguePlayoffs = tournament.format === 'league_playoffs';
  const isLadder = isLadderFormat(tournament.format);
  const leagueMatches = (matches ?? []).filter((m) => m.stage === 'league');
  // Custom League has no playoff stage by default, but can generate one (from its
  // fixed teams) the same way League + Playoffs always does -- once it has, its
  // Semifinal/Final sections should be labeled the same way too, instead of the
  // generic "Schedule" heading every non-league_playoffs format otherwise gets.
  const hasPlayoffStages = (matches ?? []).some(
    (m) => m.stage === 'semifinal' || m.stage === 'final'
  );
  const splitByStage = isLeaguePlayoffs || hasPlayoffStages;

  const matchResults: MatchResult[] = leagueMatches.map((m) => ({
    teamAId: m.team_a_id!,
    teamBId: m.team_b_id,
    scoreA: m.score_a,
    scoreB: m.score_b,
    status: m.status as 'pending' | 'complete',
  }));

  const standings = computeStandings(matchResults);
  const stages: Array<'league' | 'semifinal' | 'final'> = ['league', 'semifinal', 'final'];

  const playerCount = (players ?? []).length;
  const rosterFull = isRosterFull(tournament.max_players, playerCount);
  const remaining = slotsRemaining(tournament.max_players, playerCount);

  const confirmedPersonIds = new Set(
    (players ?? [])
      .filter((p): p is typeof p & { person_id: string } => p.person_id !== null)
      .map((p) => p.person_id)
  );
  const requestHeaders = await headers();
  const origin = `${requestHeaders.get('x-forwarded-proto') ?? 'https'}://${requestHeaders.get('host') ?? ''}`;
  const isRsvpLocked = isLeaguePlayoffs && new Date(`${tournament.date}T17:00:00+04:00`) <= new Date();

  return (
    <div className="min-h-screen bg-background">
      <header className="relative overflow-hidden bg-surface border-b border-line text-ink">
        <div
          aria-hidden
          className="absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-25 blur-2xl"
          style={{ background: 'radial-gradient(circle at 35% 35%, #d4ff3a, transparent 70%)' }}
        />
        <div className="relative max-w-2xl mx-auto px-4 py-6 text-center">
          <Image src="/logo.png" alt="PickleRally DXB" width={40} height={40} className="mx-auto mb-2 rounded-full object-cover" />
          <h1 className={`text-2xl ${headingClass}`}>{tournament.name}</h1>
          <p className="text-ink-muted text-sm mt-1 font-medium">
            {tournament.date} · <MapPin aria-hidden size={14} className="inline-block align-[-2px] mr-0.5" />{venueName} · <Clock aria-hidden size={14} className="inline-block align-[-2px] mr-0.5" />{timeslotLabel(tournament.timeslot)}
          </p>
          {!tournament.completed_at && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <a
                href={googleCalendarUrl({
                  title: tournament.name,
                  date: tournament.date,
                  timeslot: tournament.timeslot,
                  location: `${venueName}, Dubai`,
                  url: `${origin}/t/${id}`,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-semibold text-ink hover:border-accent/60"
              >
                <CalendarPlus aria-hidden size={16} className="mr-2" />
                Google Calendar
              </a>
              <a
                href={`/t/${id}/calendar.ics`}
                className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-semibold text-ink hover:border-accent/60"
              >
                <CalendarPlus aria-hidden size={16} className="mr-2" />
                Apple / Outlook
              </a>
              <a
                href={venueMapUrl(venueName)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-semibold text-ink hover:border-accent/60"
              >
                <MapPin aria-hidden size={16} className="mr-2" />
                Directions
              </a>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {!tournament.completed_at && (
          <div className={cardClass}>
            {isLeaguePlayoffs ? (
              <>
                <h2 className="text-lg font-bold text-ink mb-2">Who&apos;s Playing</h2>
                <p className="text-sm text-ink-muted mb-3">
                  {tournament.max_players != null
                    ? `${playerCount}/${tournament.max_players} confirmed`
                    : `${playerCount} confirmed`}
                  {isRsvpLocked && ' · RSVP closed'}
                </p>
                <LeagueRsvpList
                  tournamentId={id}
                  organizerId={tournament.organizer_id}
                  isLocked={isRsvpLocked}
                  confirmedPersonIds={confirmedPersonIds}
                />
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold text-ink mb-2">Join This League</h2>
                <p className="text-sm text-ink-muted mb-3">
                  {tournament.max_players != null
                    ? `${playerCount}/${tournament.max_players} signed up — ${remaining} spot${remaining === 1 ? '' : 's'} left`
                    : `${playerCount} signed up so far`}
                </p>
                {rosterFull ? (
                  <AlertBanner tone="warning">
                    This league is full ({playerCount}/{tournament.max_players}).
                  </AlertBanner>
                ) : (
                  <JoinLeagueForm tournamentId={id} />
                )}
              </>
            )}
          </div>
        )}

        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">
            Players ({(players ?? []).length})
          </h2>
          <ul className="space-y-2">
            {(players ?? []).map((p) =>
              p.person_id ? (
                <li key={p.id}>
                  <Link
                    href={`/p/${p.person_id}`}
                    className="block rounded-lg bg-navy-tint px-3 py-2 text-sm font-semibold text-ink hover:bg-navy-mid/10 transition-colors"
                  >
                    {p.name}
                  </Link>
                </li>
              ) : (
                <li
                  key={p.id}
                  className="rounded-lg bg-surface-2 px-3 py-2 text-sm font-semibold text-ink-muted"
                >
                  {p.name}
                </li>
              )
            )}
          </ul>
        </div>

        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">
            {isLeaguePlayoffs ? 'League Standings' : 'Standings'}
          </h2>
          <StandingsTable
            nameColumnHeader="Team"
            rows={standings.map((s, i) => ({
              key: s.teamId,
              name: teamById.get(s.teamId) ?? 'Unknown',
              wins: s.wins,
              losses: s.losses,
              medal: ['🥇', '🥈', '🥉'][i],
              medalLabel: ['1st place', '2nd place', '3rd place'][i],
              nameClassName: `${i === 0 ? 'font-extrabold text-base' : 'font-semibold'} text-ink`,
            }))}
          />
        </div>

        {stages.map((stage) => {
          const stageMatches = (matches ?? []).filter((m) => m.stage === stage);
          if (stageMatches.length === 0) return null;

          return (
            <div key={stage} className={cardClass}>
              <h2 className="text-lg font-bold text-ink mb-3">
                {splitByStage ? STAGE_LABELS[stage] : 'Schedule'}
              </h2>
              <ul className="space-y-2 text-sm">
                {stageMatches.map((m, i) => {
                  if (!m.team_b_id && isLeaguePlayoffs) {
                    return (
                      <li key={i} className="flex items-center justify-between">
                        <span>
                          {stage === 'league' && (
                            <span className="text-muted mr-2">R{m.round}</span>
                          )}
                          <span className="text-muted">Sitting out:</span>{' '}
                          <span className="font-semibold">{teamById.get(m.team_a_id!)}</span>
                        </span>
                      </li>
                    );
                  }
                  return (
                    <li key={i} className="flex items-center justify-between">
                      <span>
                        {stage === 'league' && (
                          <span className="text-muted mr-2">R{m.round}</span>
                        )}
                        {!isLadder && m.court !== null && (
                          <span className="text-muted mr-2">{courtLabel(m.court)}</span>
                        )}
                        <span className="font-semibold">{teamById.get(m.team_a_id!)}</span>
                        <span className="text-muted mx-1">vs</span>
                        <span className="font-semibold">
                          {m.team_b_id ? teamById.get(m.team_b_id) : 'BYE'}
                        </span>
                      </span>
                      {m.status === 'complete' && (
                        <span className="stat-num font-bold text-accent">
                          {m.score_a}-{m.score_b}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </main>
    </div>
  );
}
