// Price bands (IPL-style "sets"): players are auctioned Marquee first, then Gold,
// Silver and Bronze. put_auction_player_up() in SQL uses the same order.
import { maxBid, type AuctionRules, type OwnerPurse } from './budget';

export const TIERS = ['marquee', 'gold', 'silver', 'bronze'] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABEL: Record<Tier, string> = {
  marquee: 'Marquee',
  gold: 'Gold',
  silver: 'Silver',
  bronze: 'Bronze',
};

export function isTier(value: unknown): value is Tier {
  return typeof value === 'string' && (TIERS as readonly string[]).includes(value);
}

/** Sort key: Marquee 0 … Bronze 3, no band 4. */
export function tierRank(tier: Tier | null): number {
  return tier === null ? TIERS.length : TIERS.indexOf(tier);
}

/**
 * Starting prices per band, scaled to the kitty: an owner's average spend per
 * minimum-squad player is kitty / minSquad, and the bands sit around that so the
 * kitty can buy a mixed squad. Rounded to the bid step, never below one step.
 */
export function defaultTierPrices(rules: AuctionRules): Record<Tier, number> {
  const perPlayer = rules.kitty / rules.minSquad;
  const round = (share: number) =>
    Math.max(rules.bidIncrement, Math.round((perPlayer * share) / rules.bidIncrement) * rules.bidIncrement);
  return { marquee: round(0.6), gold: round(0.4), silver: round(0.25), bronze: round(0.15) };
}

/**
 * Suggests a band for each player from their overall win percentage (null when they
 * have played fewer than 3 games, which puts them in Bronze until they have a record).
 * Of the rated players, the top 10% are Marquee, the next 25% Gold, the next 35%
 * Silver and the rest Bronze. Always at least one Marquee when anyone is rated.
 */
export function suggestTiers(players: { id: string; winPercentage: number | null }[]): Map<string, Tier> {
  const result = new Map<string, Tier>();
  const rated = players
    .filter((p): p is { id: string; winPercentage: number } => p.winPercentage !== null)
    .sort((a, b) => b.winPercentage - a.winPercentage);

  const n = rated.length;
  const marqueeEnd = n > 0 ? Math.max(1, Math.round(n * 0.1)) : 0;
  const goldEnd = Math.max(marqueeEnd, Math.round(n * 0.35));
  const silverEnd = Math.max(goldEnd, Math.round(n * 0.7));

  rated.forEach((p, i) => {
    result.set(p.id, i < marqueeEnd ? 'marquee' : i < goldEnd ? 'gold' : i < silverEnd ? 'silver' : 'bronze');
  });
  for (const p of players) {
    if (p.winPercentage === null) result.set(p.id, 'bronze');
  }
  return result;
}

/**
 * Why an owner can't retain a player at this price before the auction, or null.
 * Same limit as bidding: they must still be able to fill their minimum squad.
 */
export function retentionError(rules: AuctionRules, purse: OwnerPurse, price: number, reserve: number): string | null {
  if (!Number.isInteger(price) || price <= 0) return 'The retention price must be a whole number above 0.';
  const limit = maxBid(rules, purse, reserve);
  if (limit === 0) return 'This owner’s squad is full or their kitty is used up.';
  if (price > limit) return `Too much: this owner can spend at most ${limit} on one player and still fill their squad.`;
  return null;
}
