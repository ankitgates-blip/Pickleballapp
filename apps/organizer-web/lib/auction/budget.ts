// IPL-style auction budget rules. Pure functions, mirrored exactly by the SQL
// functions in supabase/migrations/20261220150000_add_auction_leagues.sql, which are
// the real gatekeepers -- these exist so the auction room can show every owner's
// limit before a bid is tapped, and so the rules have unit tests.

export type AuctionRules = {
  kitty: number;
  minSquad: number;
  maxSquad: number;
  bidIncrement: number;
};

export type OwnerPurse = {
  spent: number;
  squadSize: number;
};

export function purseRemaining(rules: AuctionRules, purse: OwnerPurse): number {
  return rules.kitty - purse.spent;
}

/**
 * The cheapest base price still in the pool, not counting the player on the block.
 * This is what each still-needed squad slot is reserved at: an owner can't spend so
 * much on one player that they could no longer afford the cheapest player left for
 * every remaining minimum-squad slot. 0 when the pool is otherwise empty.
 */
export function reservePrice(poolBasePrices: number[]): number {
  if (poolBasePrices.length === 0) return 0;
  return Math.min(...poolBasePrices);
}

/**
 * The most this owner may bid on the player currently up for auction.
 * 0 means they can't bid at all (squad full, or kitty already committed).
 */
export function maxBid(rules: AuctionRules, purse: OwnerPurse, reserve: number): number {
  if (purse.squadSize >= rules.maxSquad) return 0;
  const slotsStillNeededAfterThis = Math.max(0, rules.minSquad - purse.squadSize - 1);
  return Math.max(0, purseRemaining(rules, purse) - slotsStillNeededAfterThis * reserve);
}

/** The first bid is the base price; every bid after that adds one increment. */
export function nextBidAmount(basePrice: number, currentBid: number | null, increment: number): number {
  return currentBid === null ? basePrice : currentBid + increment;
}

/**
 * Why this bid can't be placed, or null if it can. `amount` is the bid being
 * attempted, `currentBid` the standing bid (null before anyone has bid).
 */
export function bidError(params: {
  amount: number;
  basePrice: number;
  currentBid: number | null;
  ownerIsCurrentBidder: boolean;
  ownerMaxBid: number;
}): string | null {
  const { amount, basePrice, currentBid, ownerIsCurrentBidder, ownerMaxBid } = params;
  if (!Number.isInteger(amount) || amount <= 0) return 'Enter a whole number above 0.';
  if (ownerIsCurrentBidder) return 'This owner already has the highest bid.';
  if (currentBid === null && amount < basePrice) return `The opening bid must be at least the base price (${basePrice}).`;
  if (currentBid !== null && amount <= currentBid) return `The bid must be higher than ${currentBid}.`;
  if (amount > ownerMaxBid) {
    return ownerMaxBid === 0
      ? 'This owner can’t bid: their squad is full or their kitty is used up.'
      : `Too high for this owner: the most they can bid is ${ownerMaxBid}.`;
  }
  return null;
}
