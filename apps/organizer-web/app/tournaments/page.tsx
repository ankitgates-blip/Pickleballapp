// apps/organizer-web/app/tournaments/page.tsx
import Link from 'next/link';
import { requireOrganizer } from '@/lib/supabase/requireOrganizer';
import OrganizerShell from '@/app/components/OrganizerShell';
import EmptyState from '@/app/components/EmptyState';
import { cardClass, primaryButtonClass } from '@/app/components/ui';
import PageHero, { HeroStat } from '@/app/components/PageHero';
import CourtRally from '@/app/components/art/CourtRally';
import { GavelArt } from '@/app/components/art/HeroArt';

function CalendarIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth={2} />
      <path d="M3.5 9.5h17" stroke="currentColor" strokeWidth={2} />
      <path d="M8 3v4M16 3v4" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}
import { timeslotLabel } from '@/lib/tournament/timeslots';
import { formatLabel } from '@/lib/tournament/formats';
import { computeTournamentChampionName, computeTournamentRunnerUpName } from '@/lib/tournament/champion';
import { countPlayedMatches } from '@/lib/tournament/matchesCount';
import { cancelTournament } from './actions';
import TournamentCard from './TournamentCard';
import { fetchAllByIds } from '@/lib/supabase/fetchAll';

const WEEKDAY_ABBR = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// ISO date -> "WED 03 SEP", UTC-parsed so the weekday/day-of-month can't shift
// with the viewer's own timezone (same convention as this app's other
// date-labeling code).
// Greeting by the organizer's local (Dubai) hour, so it reads right whatever
// timezone the server renders in.
function greetingFor(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Dubai' }).format(now)
  );
  if (hour < 5) return 'Late night rally';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDateLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return `${WEEKDAY_ABBR[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')} ${MONTH_ABBR[d.getUTCMonth()]}`;
}

export default async function TournamentsPage() {
  const { supabase, organizer, role } = await requireOrganizer();

  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('id, name, date, timeslot, completed_at, format, venues(name)')
    .eq('organizer_id', organizer.id)
    .order('date', { ascending: false });

  const tournamentIds = (tournaments ?? []).map((t) => t.id);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcoming = (tournaments ?? [])
    .filter((t) => !t.completed_at)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  const RECENTLY_COMPLETED_LIMIT = 10;
  const recentlyCompleted = (tournaments ?? [])
    .filter((t) => Boolean(t.completed_at))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, RECENTLY_COMPLETED_LIMIT);

  const completedTournamentIds = recentlyCompleted.map((t) => t.id);

  const [{ data: players }, { data: completedTeams }, { data: completedMatches }] =
    await Promise.all([
      tournamentIds.length
        ? fetchAllByIds(tournamentIds, (ids, from, to) =>
          supabase.from('players').select('id, tournament_id, name').in('tournament_id', ids).order('id').range(from, to)
        )
        : { data: [] },
      completedTournamentIds.length
        ? fetchAllByIds(completedTournamentIds, (ids, from, to) =>
          supabase.from('teams').select('id, tournament_id, player_1_id, player_2_id').in('tournament_id', ids).order('id').range(from, to)
        )
        : { data: [] },
      completedTournamentIds.length
        ? fetchAllByIds(completedTournamentIds, (ids, from, to) =>
          supabase.from('matches').select('tournament_id, stage, team_a_id, team_b_id, score_a, score_b, status, round, court').in('tournament_id', ids).order('round', { ascending: true }).order('id').range(from, to)
        ).then(({ data, error }) => ({ data: [...data].sort((a, b) => a.round - b.round), error }))
        : { data: [] },
    ]);

  const playerCountByTournament = new Map<string, number>();
  for (const p of players ?? []) {
    playerCountByTournament.set(
      p.tournament_id,
      (playerCountByTournament.get(p.tournament_id) ?? 0) + 1
    );
  }

  const playersByTournament = new Map<string, { id: string; name: string }[]>();
  for (const p of players ?? []) {
    const list = playersByTournament.get(p.tournament_id) ?? [];
    list.push({ id: p.id, name: p.name });
    playersByTournament.set(p.tournament_id, list);
  }

  const teamsByTournament = new Map<
    string,
    { id: string; player_1_id: string; player_2_id: string }[]
  >();
  for (const t of completedTeams ?? []) {
    const list = teamsByTournament.get(t.tournament_id) ?? [];
    list.push({ id: t.id, player_1_id: t.player_1_id, player_2_id: t.player_2_id });
    teamsByTournament.set(t.tournament_id, list);
  }

  const matchesByTournament = new Map<
    string,
    {
      stage: string;
      team_a_id: string | null;
      team_b_id: string | null;
      score_a: number | null;
      score_b: number | null;
      status: string;
      round: number;
      court: number | null;
    }[]
  >();
  for (const m of completedMatches ?? []) {
    const list = matchesByTournament.get(m.tournament_id) ?? [];
    list.push({
      stage: m.stage,
      team_a_id: m.team_a_id,
      team_b_id: m.team_b_id,
      score_a: m.score_a,
      score_b: m.score_b,
      status: m.status,
      round: m.round,
      court: m.court,
    });
    matchesByTournament.set(m.tournament_id, list);
  }

  const venueNameFor = (t: { venues: unknown }) => {
    const venue = t.venues as { name: string } | { name: string }[] | null;
    if (!venue) return 'Pickleturf';
    return Array.isArray(venue) ? (venue[0]?.name ?? 'Pickleturf') : venue.name;
  };

  const todayCount = upcoming.filter((t) => {
    const d = new Date(`${t.date}T00:00:00`);
    return d.getTime() === today.getTime();
  }).length;
  const totalPlayers = new Set((players ?? []).map((p) => p.name.trim().toLowerCase())).size;

  const hasAnyList = upcoming.length > 0 || recentlyCompleted.length > 0;

  return (
    <OrganizerShell organizerName={organizer.name} role={role} containerWidth="wide">
      <PageHero
        kicker={`${greetingFor(new Date())}${organizer.name ? `, ${organizer.name.split(' ')[0]}` : ''}`}
        title="Your leagues"
        subtitle="Create a league, share the link, and run the courts from your phone."
        art={<CourtRally className="h-full w-full" />}
        wideArt
      >
        <div className="grid grid-cols-3 gap-2 sm:gap-3 nc-stagger">
          <HeroStat label="Today" value={todayCount} highlight={todayCount > 0} />
          <HeroStat label="Upcoming" value={upcoming.length} />
          <HeroStat label="Players" value={totalPlayers} />
        </div>
      </PageHero>
      <Link
        href="/auctions"
        className="nc-rise nc-lift mb-6 flex items-center gap-3 rounded-2xl border border-accent/40 bg-surface pl-5 pr-3 py-3 hover:border-accent"
        style={{ animationDelay: '0.12s' }}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-heading font-bold text-lg text-ink uppercase tracking-wide">Auction leagues</span>
          <span className="block text-sm text-ink-muted">IPL style: owners, a kitty each, and live bidding for players.</span>
        </span>
        <GavelArt className="h-16 w-20 shrink-0" />
        <span aria-hidden className="text-accent font-bold text-xl">→</span>
      </Link>
      {(tournaments ?? []).length === 0 && (
        <div className={cardClass}>
          <EmptyState
            icon={<CalendarIcon />}
            cta={
              <Link href="/tournaments/new" className={primaryButtonClass}>
                + Create League
              </Link>
            }
          >
            No leagues yet. Here&apos;s how to run your first one:
          </EmptyState>
          <ol className="mt-4 space-y-3">
            {[
              { title: 'Create a league', body: 'Pick the venue, date, time slot and format. Set a player cap if courts are limited.' },
              { title: 'Share the invite', body: 'Send the join link to your WhatsApp group. Players add their own names, no app needed.' },
              { title: 'Play and score', body: 'Generate rounds, enter scores courtside, and share results and the leaderboard when you are done.' },
            ].map((step, i) => (
              <li key={step.title} className="flex gap-3 rounded-xl border border-line bg-surface-2 p-3.5">
                <span className="score-num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent text-lg">
                  {i + 1}
                </span>
                <span>
                  <span className="block font-semibold text-ink">{step.title}</span>
                  <span className="block text-sm text-ink-muted">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {hasAnyList && (
        <div className="pb-8">
          {upcoming.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-ink mb-3 font-heading uppercase tracking-wide flex items-center gap-2"><span className="h-5 w-1.5 rounded-full bg-accent" aria-hidden />Upcoming Leagues</h2>
              <ul className="nc-stagger grid gap-3 lg:grid-cols-2 lg:gap-4">
                {upcoming.map((t) => {
                  const playerCount = playerCountByTournament.get(t.id) ?? 0;
                  const daysAway = Math.round(
                    (new Date(`${t.date}T00:00:00`).getTime() - today.getTime()) / 86400000
                  );
                  const status = daysAway < 0 ? 'overdue' : daysAway === 0 ? 'today' : 'upcoming';
                  const dateLabel =
                    status === 'today'
                      ? `${timeslotLabel(t.timeslot)}`
                      : status === 'overdue'
                        ? formatDateLabel(t.date)
                        : `IN ${daysAway} DAY${daysAway === 1 ? '' : 'S'} · ${formatDateLabel(t.date)}`;
                  return (
                    <li key={t.id}>
                      <TournamentCard
                        tournamentId={t.id}
                        status={status}
                        dateLabel={dateLabel}
                        format={formatLabel(t.format).toUpperCase()}
                        title={t.name}
                        venue={venueNameFor(t)}
                        playerCount={playerCount}
                        ctaHref={`/tournaments/${t.id}/roster`}
                        ctaLabel="Manage tournament"
                        cancelAction={cancelTournament.bind(null, t.id)}
                        canCancel={role === 'owner'}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {recentlyCompleted.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-ink mb-3 font-heading uppercase tracking-wide flex items-center gap-2"><span className="h-5 w-1.5 rounded-full bg-gold-bright" aria-hidden />Recently Completed</h2>
              <ul className="nc-stagger grid gap-3 lg:grid-cols-2 lg:gap-4">
                {recentlyCompleted.map((t) => {
                  const playerCount = playerCountByTournament.get(t.id) ?? 0;
                  const matches = matchesByTournament.get(t.id) ?? [];
                  const teams = teamsByTournament.get(t.id) ?? [];
                  const players = playersByTournament.get(t.id) ?? [];
                  const championName = computeTournamentChampionName({
                    format: t.format,
                    completedAt: t.completed_at,
                    matches,
                    teams,
                    players,
                  });
                  const runnerUpName = computeTournamentRunnerUpName({
                    format: t.format,
                    completedAt: t.completed_at,
                    matches,
                    teams,
                    players,
                  });
                  return (
                    <li key={t.id}>
                      <TournamentCard
                        tournamentId={t.id}
                        status="completed"
                        dateLabel={`${formatDateLabel(t.date)} · ${timeslotLabel(t.timeslot)}`}
                        format={formatLabel(t.format).toUpperCase()}
                        title={t.name}
                        champion={championName}
                        runnerUp={runnerUpName}
                        venue={venueNameFor(t)}
                        playerCount={playerCount}
                        matchesCount={countPlayedMatches(matches)}
                        ctaHref={`/tournaments/${t.id}/results`}
                        ctaLabel="View results"
                        cancelAction={cancelTournament.bind(null, t.id)}
                        isCompleted
                        canCancel={role === 'owner'}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </OrganizerShell>
  );
}
