import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuctionBidRow, AuctionLeagueRow, AuctionOwnerRow, AuctionPlayerRow } from './view';

export const AUCTION_LEAGUE_COLUMNS =
  'id, organizer_id, name, kitty, currency, min_squad, max_squad, bid_increment, status, current_player_id, current_bid, current_bidder_id, games_per_tie, owner_bidding, call_stage, last_sold_player_id, last_sold_at';

/** Loads one auction league with its owners and player pool. null if it doesn't exist. */
export async function loadAuction(
  supabase: SupabaseClient,
  leagueId: string
): Promise<{
  league: AuctionLeagueRow & { organizer_id: string };
  owners: AuctionOwnerRow[];
  players: AuctionPlayerRow[];
  bids: AuctionBidRow[];
} | null> {
  const [{ data: league }, { data: owners, error: ownersError }, { data: players, error: playersError }, { data: bids }] =
    await Promise.all([
      supabase.from('auction_leagues').select(AUCTION_LEAGUE_COLUMNS).eq('id', leagueId).maybeSingle(),
      supabase
        .from('auction_owners')
        .select('id, name, team_name')
        .eq('league_id', leagueId)
        .order('created_at', { ascending: true }),
      supabase
        .from('auction_players')
        .select('id, person_id, base_price, status, owner_id, sold_price, sold_at, tier, retained, people(name, photo_url)')
        .eq('league_id', leagueId),
      // Only bids on players still in play matter (the one on the block); sold
      // players' bids are history. Kept small by the league filter + order + limit.
      supabase
        .from('auction_bids')
        .select('id, player_id, owner_id, amount, created_at')
        .eq('league_id', leagueId)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

  if (!league) return null;
  if (ownersError) throw new Error(ownersError.message);
  if (playersError) throw new Error(playersError.message);

  return {
    league: league as AuctionLeagueRow & { organizer_id: string },
    owners: owners ?? [],
    players: (players ?? []).map((p) => {
      const person = (Array.isArray(p.people) ? p.people[0] : p.people) as
        | { name: string; photo_url: string | null }
        | null
        | undefined;
      return {
        id: p.id,
        person_id: p.person_id,
        name: person?.name ?? 'Unknown player',
        photo_url: person?.photo_url ?? null,
        base_price: p.base_price,
        status: p.status,
        owner_id: p.owner_id,
        sold_price: p.sold_price,
        sold_at: p.sold_at,
        tier: p.tier,
        retained: p.retained,
      } as AuctionPlayerRow;
    }),
    bids: (bids ?? []) as AuctionBidRow[],
  };
}
