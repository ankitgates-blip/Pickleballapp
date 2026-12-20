import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuctionLeagueRow, AuctionOwnerRow, AuctionPlayerRow } from './view';

export const AUCTION_LEAGUE_COLUMNS =
  'id, organizer_id, name, kitty, currency, min_squad, max_squad, bid_increment, status, current_player_id, current_bid, current_bidder_id';

/** Loads one auction league with its owners and player pool. null if it doesn't exist. */
export async function loadAuction(
  supabase: SupabaseClient,
  leagueId: string
): Promise<{
  league: AuctionLeagueRow & { organizer_id: string };
  owners: AuctionOwnerRow[];
  players: AuctionPlayerRow[];
} | null> {
  const [{ data: league }, { data: owners, error: ownersError }, { data: players, error: playersError }] =
    await Promise.all([
      supabase.from('auction_leagues').select(AUCTION_LEAGUE_COLUMNS).eq('id', leagueId).maybeSingle(),
      supabase
        .from('auction_owners')
        .select('id, name, team_name')
        .eq('league_id', leagueId)
        .order('created_at', { ascending: true }),
      supabase
        .from('auction_players')
        .select('id, person_id, base_price, status, owner_id, sold_price, sold_at, people(name, photo_url)')
        .eq('league_id', leagueId),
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
      } as AuctionPlayerRow;
    }),
  };
}
