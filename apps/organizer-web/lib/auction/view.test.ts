import { describe, it, expect } from 'vitest';
import { buildAuctionView, formatMoney, setupWarnings, type AuctionLeagueRow, type AuctionPlayerRow } from './view';

const league: AuctionLeagueRow = {
  id: 'l1',
  name: 'APL',
  kitty: 1000,
  currency: 'pts',
  min_squad: 3,
  max_squad: 4,
  bid_increment: 10,
  status: 'live',
  current_player_id: null,
  current_bid: null,
  current_bidder_id: null,
  games_per_tie: 3,
  owner_bidding: false,
  call_stage: 0,
  last_sold_player_id: null,
  last_sold_at: null,
};

const owners = [
  { id: 'o1', name: 'Ann', team_name: 'Aces' },
  { id: 'o2', name: 'Bob', team_name: 'Blasters' },
];

function player(id: string, base: number, extra: Partial<AuctionPlayerRow> = {}): AuctionPlayerRow {
  return {
    id,
    person_id: `person-${id}`,
    name: id.toUpperCase(),
    photo_url: null,
    base_price: base,
    status: 'available',
    owner_id: null,
    sold_price: null,
    sold_at: null,
    tier: null,
    retained: false,
    ...extra,
  };
}

describe('buildAuctionView', () => {
  const players = [
    player('a', 200, { status: 'sold', owner_id: 'o1', sold_price: 300, sold_at: '2026-12-20T10:00:00Z' }),
    player('b', 100, { status: 'sold', owner_id: 'o1', sold_price: 150, sold_at: '2026-12-20T10:05:00Z' }),
    player('c', 500),
    player('d', 50),
    player('e', 80, { status: 'unsold' }),
  ];

  it('works out each owner’s purse and squad', () => {
    const view = buildAuctionView(league, owners, players);
    const ann = view.owners[0];
    expect(ann.spent).toBe(450);
    expect(ann.remaining).toBe(550);
    expect(ann.squad.map((p) => p.id)).toEqual(['a', 'b']);
    expect(view.owners[1].spent).toBe(0);
  });

  it('reserves the cheapest player left in the pool, excluding the one on the block', () => {
    const view = buildAuctionView(
      { ...league, current_player_id: 'd', current_bid: 60, current_bidder_id: 'o1' },
      owners,
      players
    );
    // Cheapest left without d is e at 80. Bob (0 players, needs 3) keeps 2 × 80 back.
    expect(view.owners[1].maxBid).toBe(1000 - 160);
    // Ann has 2, this buy is her 3rd: nothing held back.
    expect(view.owners[0].maxBid).toBe(550);
    expect(view.onBlock?.id).toBe('d');
    expect(view.nextBid).toBe(70);
    expect(view.available.map((p) => p.id)).toEqual(['c']);
  });

  it('opens the next bid at the base price', () => {
    const view = buildAuctionView({ ...league, current_player_id: 'c' }, owners, players);
    expect(view.nextBid).toBe(500);
    expect(view.currentBid).toBeNull();
  });

  it('lists recent sales newest first and unsold players separately', () => {
    const view = buildAuctionView(league, owners, players);
    expect(view.recentSales.map((p) => p.id)).toEqual(['b', 'a']);
    expect(view.unsold.map((p) => p.id)).toEqual(['e']);
    expect(view.onBlock).toBeNull();
    expect(view.nextBid).toBeNull();
  });
});

describe('sets and bid history', () => {
  const pool = [player('m', 300, { tier: 'marquee' }), player('g1', 200, { tier: 'gold' }), player('g2', 200, { tier: 'gold' }), player('x', 50)];

  it('picks the next set from the highest band left', () => {
    expect(buildAuctionView(league, owners, pool).currentSet).toEqual({ tier: 'marquee', left: 1 });
    const onBlock = buildAuctionView({ ...league, current_player_id: 'm' }, owners, pool);
    expect(onBlock.currentSet).toEqual({ tier: 'gold', left: 2 });
    expect(onBlock.available.map((p) => p.id)).toEqual(['g1', 'g2', 'x']);
  });

  it('lists bids on the player on the block, newest first, with team names', () => {
    const view = buildAuctionView({ ...league, current_player_id: 'm', current_bid: 310, current_bidder_id: 'o2' }, owners, pool, [
      { id: 'b1', player_id: 'm', owner_id: 'o1', amount: 300, created_at: '2026-12-20T10:00:00Z' },
      { id: 'b2', player_id: 'm', owner_id: 'o2', amount: 310, created_at: '2026-12-20T10:00:05Z' },
      { id: 'b0', player_id: 'g1', owner_id: 'o2', amount: 200, created_at: '2026-12-20T09:00:00Z' },
    ]);
    expect(view.bids.map((b) => `${b.teamName} ${b.amount}`)).toEqual(['Blasters 310', 'Aces 300']);
  });
});

describe('formatMoney', () => {
  it('adds thousands separators and the label', () => {
    expect(formatMoney(12500, 'AED')).toBe('12,500 AED');
  });
});

describe('setupWarnings', () => {
  const rules = { kitty: 1000, minSquad: 4, maxSquad: 6, bidIncrement: 10 };

  it('warns when the pool is too small for every squad', () => {
    expect(setupWarnings({ ownerCount: 2, playerCount: 6, rules, cheapestBasePrice: 50 })[0]).toMatch(/needs 8 players/);
  });
  it('warns when the kitty cannot buy a minimum squad', () => {
    expect(setupWarnings({ ownerCount: 2, playerCount: 8, rules, cheapestBasePrice: 300 })[0]).toMatch(/kitty/);
  });
  it('is quiet when everything fits', () => {
    expect(setupWarnings({ ownerCount: 2, playerCount: 8, rules, cheapestBasePrice: 50 })).toEqual([]);
  });
});
