import { requireOrganizer } from '@/lib/supabase/requireOrganizer';
import OrganizerShell from '@/app/components/OrganizerShell';
import TournamentNav from '@/app/components/TournamentNav';
import { cardClass, primaryButtonClass, accentButtonClass, pillClass, headingClass } from '@/app/components/ui';
import { formatLabel, isIndividualFormat } from '@/lib/tournament/formats';
import { pairTeam, shuffleRemaining, removeTeam } from './actions';
import ThreatBadge from '@/app/components/ThreatBadge';
import PersonAvatar from '@/app/components/PersonAvatar';
import SaveButton from '@/app/components/SaveButton';
import { fetchOrganizerWinData, winPercentagesFromWinData } from '@/lib/stats/buildWinPercentageByPersonId';
import AlertBanner from '@/app/components/AlertBanner';

const LEAGUE_PLAYOFFS_TEAM_CAP = 8;

export default async function TeamsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, organizer, role } = await requireOrganizer();

  // All of this page's reads are independent, so they go out in one parallel batch
  // instead of one round trip after another.
  const [
    { data: tournament },
    { data: players },
    { data: teams },
    { data: allPeople },
    { count: leagueMatchCount },
    winData,
  ] = await Promise.all([
    supabase
      .from('tournaments')
      .select('name, date, format, venues(name)')
      .eq('id', id)
      .single(),
    supabase
      .from('players')
      .select('id, name, person_id')
      .eq('tournament_id', id)
      .order('created_at', { ascending: true }),
    supabase
      .from('teams')
      .select('id, player_1_id, player_2_id, is_ad_hoc')
      .eq('tournament_id', id),
    supabase
      .from('people')
      .select('id, photo_url')
      .eq('organizer_id', organizer.id),
    supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('tournament_id', id)
      .eq('stage', 'league'),
    fetchOrganizerWinData(supabase, organizer.id),
  ]);

  const isLeaguePlayoffs = tournament?.format === 'league_playoffs';
  const isAutoPaired = isIndividualFormat(tournament?.format ?? '');

  const venue = tournament?.venues as { name: string } | { name: string }[] | null;
  const venueName = Array.isArray(venue) ? (venue[0]?.name ?? 'Pickleturf') : (venue?.name ?? 'Pickleturf');

  const fixedTeams = (teams ?? []).filter((t) => !t.is_ad_hoc);

  const winPercentageByPersonId = winPercentagesFromWinData(
    winData,
    (players ?? []).map((p) => p.person_id)
  );

  const photoUrlByPersonId = new Map((allPeople ?? []).map((p) => [p.id, p.photo_url as string | null]));

  const hasLeagueMatches = (leagueMatchCount ?? 0) > 0;

  const teamCount = (teams ?? []).length;
  const atCap = isLeaguePlayoffs && teamCount >= LEAGUE_PLAYOFFS_TEAM_CAP;

  const pairedPlayerIds = new Set(
    fixedTeams.flatMap((t) => [t.player_1_id, t.player_2_id])
  );
  const unpairedPlayers = (players ?? []).filter((p) => !pairedPlayerIds.has(p.id));
  const playerById = new Map((players ?? []).map((p) => [p.id, p.name]));
  const personIdByPlayerId = new Map((players ?? []).map((p) => [p.id, p.person_id as string | null]));
  const winPercentageForPlayerId = (playerId: string): number | null => {
    const personId = personIdByPlayerId.get(playerId);
    return personId ? (winPercentageByPersonId.get(personId) ?? null) : null;
  };
  const photoUrlForPlayerId = (playerId: string): string | null => {
    const personId = personIdByPlayerId.get(playerId);
    return personId ? (photoUrlByPersonId.get(personId) ?? null) : null;
  };

  const pairTeamWithId = pairTeam.bind(null, id);
  const shuffleRemainingWithId = shuffleRemaining.bind(null, id);
  const selectClass =
    'rounded-lg border border-line bg-surface-2 text-ink px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent flex-1';

  return (
    <OrganizerShell
      organizerName={organizer.name}
      role={role}
      contextStrip={{ title: tournament?.name ?? '', dateLabel: tournament?.date ?? '', venueName }}
    >
      <TournamentNav tournamentId={id} current="teams" />
      <div className="flex items-center justify-between mb-6">
        <h1 className={`text-2xl ${headingClass}`}>Pair Teams</h1>
        {isLeaguePlayoffs && (
          <span className="text-sm font-semibold text-accent bg-navy-tint rounded-full px-3 py-1">
            {teamCount}/{LEAGUE_PLAYOFFS_TEAM_CAP} teams
          </span>
        )}
      </div>

      {isLeaguePlayoffs && hasLeagueMatches && (
        <AlertBanner tone="warning" className="mb-6">
          This tournament already has a generated schedule. Removing a team also deletes its
          existing matches and their scores. After changing teams, head to Bracket and use
          Regenerate All Rounds to rebuild a clean schedule from the current team list.
        </AlertBanner>
      )}

      {tournament?.format === 'custom' && unpairedPlayers.length > 0 && (
        <AlertBanner tone="info" className="mb-6">
          {unpairedPlayers.length} player{unpairedPlayers.length === 1 ? '' : 's'} unpaired —
          nobody is stuck on the bench. Matches generated while anyone is unpaired pair players
          directly instead of using the teams below, so everyone still gets games.
        </AlertBanner>
      )}

      {isAutoPaired ? (
        <AlertBanner tone="info" className="mb-6">
          {formatLabel(tournament?.format ?? '')} auto-generates partners each round — head to
          Bracket to generate the schedule.
        </AlertBanner>
      ) : atCap ? (
        <AlertBanner tone="warning" className="mb-6">
          8/8 teams — maximum reached for this format.
        </AlertBanner>
      ) : (
        <>
          {unpairedPlayers.length >= 2 && (
            <div className={`${cardClass} mb-6 text-center`}>
              <p className="text-ink-muted mb-3">
                {unpairedPlayers.length} players unpaired. Shuffle them into balanced teams
                (strongest with weakest, by skill rating), or pair manually below.
              </p>
              <form action={shuffleRemainingWithId}>
                <SaveButton className={accentButtonClass} pendingLabel="Shuffling…">
                  Shuffle Remaining Players
                </SaveButton>
              </form>
            </div>
          )}

          <div className={`${cardClass} mb-6`}>
            <form action={pairTeamWithId} className="flex flex-col sm:flex-row gap-3">
              <select name="player1Id" required defaultValue="" className={selectClass}>
                <option value="" disabled>Player 1</option>
                {unpairedPlayers.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select name="player2Id" required defaultValue="" className={selectClass}>
                <option value="" disabled>Player 2</option>
                {unpairedPlayers.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <SaveButton className={primaryButtonClass} pendingLabel="Pairing…">
                Pair
              </SaveButton>
            </form>
          </div>
        </>
      )}

      <div className={`${cardClass} mb-6`}>
        <h2 className="text-lg font-bold text-ink mb-3">Teams ({fixedTeams.length})</h2>
        <ul className="space-y-2">
          {fixedTeams.map((t) => {
            const removeTeamForTeam = removeTeam.bind(null, id, t.id);
            return (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-navy-tint px-3 py-2 text-sm font-semibold text-ink"
              >
                <span className="flex items-center gap-2.5 flex-wrap">
                  <span className="flex -space-x-2 flex-shrink-0">
                    <PersonAvatar photoUrl={photoUrlForPlayerId(t.player_1_id)} name={playerById.get(t.player_1_id) ?? '?'} size={28} />
                    <PersonAvatar photoUrl={photoUrlForPlayerId(t.player_2_id)} name={playerById.get(t.player_2_id) ?? '?'} size={28} />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    {playerById.get(t.player_1_id)}
                    <ThreatBadge winPercentage={winPercentageForPlayerId(t.player_1_id)} />
                  </span>
                  <span>/</span>
                  <span className="inline-flex items-center gap-1.5">
                    {playerById.get(t.player_2_id)}
                    <ThreatBadge winPercentage={winPercentageForPlayerId(t.player_2_id)} />
                  </span>
                </span>
                {role === 'owner' && (
                  <form action={removeTeamForTeam}>
                    <SaveButton
                      className="text-xs font-semibold text-accent hover:text-loss transition-colors disabled:opacity-50"
                      pendingLabel="Removing…"
                    >
                      Remove
                    </SaveButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className={cardClass}>
        <h2 className="text-lg font-bold text-ink mb-3">
          Unpaired players ({unpairedPlayers.length})
        </h2>
        <ul className="flex flex-wrap gap-2">
          {unpairedPlayers.map((p) => (
            <li key={p.id} className={`${pillClass} bg-surface-2 text-ink gap-1.5`}>
              {p.name}
              <ThreatBadge winPercentage={winPercentageForPlayerId(p.id)} />
            </li>
          ))}
        </ul>
      </div>
    </OrganizerShell>
  );
}
