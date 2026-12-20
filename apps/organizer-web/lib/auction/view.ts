// Turns the raw auction rows into what the auction room and the public page show:
// each owner's purse, squad and bidding limit, the pool, and the player on the block.
import { maxBid, nextBidAmount, purseRemaining, reservePrice, type AuctionRules } from './budget';
import { tierRank, type Tier } from './tiers';

export type AuctionStatus = 'setup' | 'live' | 'complete';
export const AUCTION_STATUS_LABEL: Record<AuctionStatus, string> = {
  setup: 'Setting up',
  live: 'Auction live',
  complete: 'Squads final',
};

export type AuctionPlayerStatus = 'available' | 'sold' | 'unsold';

export type AuctionLeagueRow = {
  id: string;
  name: string;
  kitty: number;
  currency: string;
  min_squad: number;
  max_squad: number;
  bid_increment: number;
  status: AuctionStatus;
  current_player_id: string | null;
  current_bid: number | null;
  current_bidder_id: string | null;
  games_per_tie: number;
  owner_bidding: boolean;
  call_stage: number;
  last_sold_player_id: string | null;
  last_sold_at: string | null;
};

export type AuctionBidRow = { id: string; player_id: string; owner_id: string; amount: number; created_at: string };

export type AuctionOwnerRow = { id: string; name: string; team_name: string };

export type AuctionPlayerRow = {
  id: string;
  person_id: string;
  name: string;
  photo_url: string | null;
  base_price: number;
  status: AuctionPlayerStatus;
  owner_id: string | null;
  sold_price: number | null;
  sold_at: string | null;
  tier: Tier | null;
  retained: boolean;
};

export type OwnerView = {
  id: string;
  name: string;
  teamName: string;
  spent: number;
  remaining: number;
  squad: AuctionPlayerRow[];
  /** Most this owner can bid on the player on the block right now. */
  maxBid: number;
  /** Squad has reached the minimum size. */
  squadComplete: boolean;
};

export type AuctionView = {
  rules: AuctionRules;
  owners: OwnerView[];
  onBlock: AuctionPlayerRow | null;
  currentBid: number | null;
  currentBidderId: string | null;
  /** What a one-tap bid would be right now (base price, or standing bid + increment). */
  nextBid: number | null;
  available: AuctionPlayerRow[];
  unsold: AuctionPlayerRow[];
  sold: AuctionPlayerRow[];
  /** Sale order, most recent first. */
  recentSales: AuctionPlayerRow[];
  /** The set the next random pick comes from (null = players with no band), and how many are left in it. */
  currentSet: { tier: Tier | null; left: number } | null;
  /** Bids on the player on the block, newest first. */
  bids: (AuctionBidRow & { teamName: string })[];
};

export function rulesOf(league: AuctionLeagueRow): AuctionRules {
  return {
    kitty: league.kitty,
    minSquad: league.min_squad,
    maxSquad: league.max_squad,
    bidIncrement: league.bid_increment,
  };
}

export function buildAuctionView(
  league: AuctionLeagueRow,
  owners: AuctionOwnerRow[],
  players: AuctionPlayerRow[],
  bids: AuctionBidRow[] = []
): AuctionView {
  const rules = rulesOf(league);
  const onBlock = players.find((p) => p.id === league.current_player_id) ?? null;

  const reserve = reservePrice(
    players
      .filter((p) => (p.status === 'available' || p.status === 'unsold') && p.id !== league.current_player_id)
      .map((p) => p.base_price)
  );

  const byName = (a: AuctionPlayerRow, b: AuctionPlayerRow) => a.name.localeCompare(b.name);

  const ownerViews: OwnerView[] = owners.map((o) => {
    const squad = players
      .filter((p) => p.status === 'sold' && p.owner_id === o.id)
      .sort((a, b) => (b.sold_price ?? 0) - (a.sold_price ?? 0) || byName(a, b));
    const purse = { spent: squad.reduce((sum, p) => sum + (p.sold_price ?? 0), 0), squadSize: squad.length };
    return {
      id: o.id,
      name: o.name,
      teamName: o.team_name,
      spent: purse.spent,
      remaining: purseRemaining(rules, purse),
      squad,
      maxBid: maxBid(rules, purse, reserve),
      squadComplete: squad.length >= rules.minSquad,
    };
  });

  const sold = players.filter((p) => p.status === 'sold');

  return {
    rules,
    owners: ownerViews,
    onBlock,
    currentBid: onBlock ? league.current_bid : null,
    currentBidderId: onBlock ? league.current_bidder_id : null,
    nextBid: onBlock ? nextBidAmount(onBlock.base_price, league.current_bid, league.bid_increment) : null,
    available: players
      .filter((p) => p.status === 'available' && p.id !== league.current_player_id)
      .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || b.base_price - a.base_price || byName(a, b)),
    unsold: players.filter((p) => p.status === 'unsold').sort(byName),
    sold,
    recentSales: [...sold].sort((a, b) => (b.sold_at ?? '').localeCompare(a.sold_at ?? '')),
    currentSet: currentSetOf(players.filter((p) => p.status === 'available' && p.id !== league.current_player_id)),
    bids: onBlock
      ? bids
          .filter((b) => b.player_id === onBlock.id)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map((b) => ({ ...b, teamName: owners.find((o) => o.id === b.owner_id)?.team_name ?? '' }))
      : [],
  };
}

function currentSetOf(available: AuctionPlayerRow[]): AuctionView['currentSet'] {
  if (available.length === 0) return null;
  const best = Math.min(...available.map((p) => tierRank(p.tier)));
  const inSet = available.filter((p) => tierRank(p.tier) === best);
  return { tier: inSet[0].tier, left: inSet.length };
}

/** "1,250 pts" */
export function formatMoney(amount: number, currency: string): string {
  return `${amount.toLocaleString('en-US')} ${currency}`;
}

/**
 * Setup warnings shown before the auction starts. Not blockers: the organiser may
 * deliberately run a short pool and fill gaps later.
 */
export function setupWarnings(params: {
  ownerCount: number;
  playerCount: number;
  rules: AuctionRules;
  cheapestBasePrice: number | null;
}): string[] {
  const { ownerCount, playerCount, rules, cheapestBasePrice } = params;
  const warnings: string[] = [];
  const needed = ownerCount * rules.minSquad;
  if (ownerCount >= 2 && playerCount < needed) {
    warnings.push(
      `${ownerCount} owners × ${rules.minSquad} players each needs ${needed} players, but the pool has ${playerCount}.`
    );
  }
  if (cheapestBasePrice !== null && cheapestBasePrice * rules.minSquad > rules.kitty) {
    warnings.push(
      `The kitty can’t cover ${rules.minSquad} of even the cheapest players. Raise the kitty or lower base prices.`
    );
  }
  return warnings;
}
