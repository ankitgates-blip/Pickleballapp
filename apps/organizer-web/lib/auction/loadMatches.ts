import type { SupabaseClient } from '@supabase/supabase-js';
import type { Tie, TieGame } from './standings';

export type TieGameRow = TieGame & {
  id: string;
  gameNo: number;
  homePlayer1Id: string | null;
  homePlayer2Id: string | null;
  awayPlayer1Id: string | null;
  awayPlayer2Id: string | null;
};

/** Fixtures (ties) and their games for one auction league, in play order. */
export async function loadAuctionMatches(
  supabase: SupabaseClient,
  leagueId: string
): Promise<{ ties: Tie[]; games: TieGameRow[] }> {
  const [{ data: ties, error: tiesError }, { data: games, error: gamesError }] = await Promise.all([
    supabase
      .from('auction_ties')
      .select('id, round, home_owner_id, away_owner_id, created_at')
      .eq('league_id', leagueId)
      .order('round', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('auction_tie_games')
      .select('id, tie_id, game_no, home_score, away_score, status, home_player_1_id, home_player_2_id, away_player_1_id, away_player_2_id')
      .eq('league_id', leagueId)
      .order('game_no', { ascending: true }),
  ]);
  if (tiesError) throw new Error(tiesError.message);
  if (gamesError) throw new Error(gamesError.message);

  return {
    ties: (ties ?? []).map((t) => ({ id: t.id, round: t.round, homeOwnerId: t.home_owner_id, awayOwnerId: t.away_owner_id })),
    games: (games ?? []).map((g) => ({
      id: g.id,
      tieId: g.tie_id,
      gameNo: g.game_no,
      homeScore: g.home_score,
      awayScore: g.away_score,
      status: g.status as 'pending' | 'complete',
      homePlayer1Id: g.home_player_1_id,
      homePlayer2Id: g.home_player_2_id,
      awayPlayer1Id: g.away_player_1_id,
      awayPlayer2Id: g.away_player_2_id,
    })),
  };
}
