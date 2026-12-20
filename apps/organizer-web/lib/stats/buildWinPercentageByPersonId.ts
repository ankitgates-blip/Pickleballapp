import { buildPersonMatchRecords } from './buildPersonMatchRecords';
import { winPercentageFromRecords } from './winRate';
import type { RawMatch, RawTeam } from './types';
import { fetchAllByIds } from '@/lib/supabase/fetchAll';

// Matches this codebase's own MIN_MATCHES_PLAYED convention (lib/stats/playerOfTheMonth.ts).
// Without this floor, a brand-new player who has won their only match shows as "100%" here,
// which winsVsHigherRated.ts then reads as genuinely higher-rated -- so beating a new player
// with a tiny sample size incorrectly counted as an upset over a strong opponent. Returning
// null below MIN_SAMPLE (the same signal winPercentageFromRecords already uses for zero
// matches) lets every existing consumer's `?? 0`/null-handling treat an unrated player as
// unrated, not as either "very good" or "very bad."
const MIN_SAMPLE = 3;

type SupabaseLike = {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

export type OrganizerWinData = { allTeams: RawTeam[]; allCompleteMatches: RawMatch[] };

// Fetches every team/player/match for the organizer. Split out from the per-person
// computation so pages can start this fetch at the same time as their own queries
// instead of waiting for them to finish first.
export async function fetchOrganizerWinData(
  supabase: SupabaseLike,
  organizerId: string
): Promise<OrganizerWinData> {
  const { data: allTournaments } = await supabase
    .from('tournaments')
    .select('id, date')
    .eq('organizer_id', organizerId);

  const allTournamentIds = (allTournaments ?? []).map((t: { id: string }) => t.id);
  const dateByTournamentId = new Map<string, string>(
    (allTournaments ?? []).map((t: { id: string; date: string | null }) => [t.id, t.date ?? ''])
  );

  // Independent reads: send them together rather than one after another.
  const [{ data: allTeamsRaw }, { data: allPlayersRaw }, { data: allMatchesRaw }] = allTournamentIds.length
    ? await Promise.all([
        fetchAllByIds<{ id: string; player_1_id: string; player_2_id: string }>(allTournamentIds, (ids, from, to) =>
          supabase.from('teams').select('id, player_1_id, player_2_id').in('tournament_id', ids).order('id').range(from, to)
        ),
        fetchAllByIds<{ id: string; person_id: string | null }>(allTournamentIds, (ids, from, to) =>
          supabase.from('players').select('id, person_id').in('tournament_id', ids).order('id').range(from, to)
        ),
        fetchAllByIds<{
          tournament_id: string;
          round: number | null;
          stage: string | null;
          team_a_id: string | null;
          team_b_id: string | null;
          score_a: number | null;
          score_b: number | null;
          status: string;
        }>(allTournamentIds, (ids, from, to) =>
          supabase.from('matches').select('tournament_id, round, stage, team_a_id, team_b_id, score_a, score_b, status').in('tournament_id', ids).order('id').range(from, to)
        ),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const personIdByAllPlayerId = new Map(
    (allPlayersRaw ?? []).map((p: { id: string; person_id: string | null }) => [p.id, p.person_id])
  );

  // venueName is never read by the win-rate or skill-rating code, so it's left blank.
  // tournamentId on teams is likewise unused.
  const allTeams: RawTeam[] = (allTeamsRaw ?? [])
    .map((t: { id: string; player_1_id: string; player_2_id: string }) => ({
      id: t.id,
      tournamentId: '',
      player1PersonId: personIdByAllPlayerId.get(t.player_1_id) ?? '',
      player2PersonId: personIdByAllPlayerId.get(t.player_2_id) ?? '',
    }))
    .filter((t: RawTeam) => t.player1PersonId && t.player2PersonId);

  const allCompleteMatches: RawMatch[] = (allMatchesRaw ?? [])
    .filter(
      (m: { team_b_id: string | null; status: string }) =>
        m.team_b_id !== null && m.status === 'complete'
    )
    .map(
      (m: {
        tournament_id: string;
        round: number | null;
        stage: string | null;
        team_a_id: string | null;
        team_b_id: string | null;
        score_a: number | null;
        score_b: number | null;
      }) => ({
        tournamentId: m.tournament_id,
        // Date, round and stage put matches in playing order for the skill rating.
        tournamentDate: dateByTournamentId.get(m.tournament_id) ?? '',
        round: m.round ?? 0,
        stage: m.stage ?? 'league',
        venueName: '',
        teamAId: m.team_a_id!,
        teamBId: m.team_b_id!,
        scoreA: m.score_a ?? 0,
        scoreB: m.score_b ?? 0,
        status: 'complete' as const,
      })
    );

  return { allTeams, allCompleteMatches };
}

export function winPercentagesFromWinData(
  { allTeams, allCompleteMatches }: OrganizerWinData,
  personIds: (string | null)[]
): Map<string, number | null> {
  const winPercentageByPersonId = new Map<string, number | null>();
  for (const personId of personIds) {
    if (!personId || winPercentageByPersonId.has(personId)) continue;
    const records = buildPersonMatchRecords(personId, allCompleteMatches, allTeams);
    winPercentageByPersonId.set(
      personId,
      records.length >= MIN_SAMPLE ? winPercentageFromRecords(records) : null
    );
  }

  return winPercentageByPersonId;
}

// Roster and Teams pages both need each rostered player's OVERALL win percentage
// (across every tournament with this organizer, not just the current one) to feed
// ThreatBadge -- previously ~65 lines of identical query/mapping code duplicated
// in both pages. Centralized here instead.
export async function buildWinPercentageByPersonId(
  supabase: SupabaseLike,
  organizerId: string,
  personIds: (string | null)[]
): Promise<Map<string, number | null>> {
  return winPercentagesFromWinData(await fetchOrganizerWinData(supabase, organizerId), personIds);
}
