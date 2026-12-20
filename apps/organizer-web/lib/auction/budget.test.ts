import { describe, it, expect } from 'vitest';
import { bidError, maxBid, nextBidAmount, purseRemaining, reservePrice } from './budget';

const rules = { kitty: 1000, minSquad: 4, maxSquad: 6, bidIncrement: 10 };

describe('purseRemaining', () => {
  it('is the kitty minus what has been spent', () => {
    expect(purseRemaining(rules, { spent: 350, squadSize: 2 })).toBe(650);
  });
});

describe('reservePrice', () => {
  it('is the cheapest base price left in the pool', () => {
    expect(reservePrice([200, 50, 100])).toBe(50);
  });
  it('is 0 when nobody else is left', () => {
    expect(reservePrice([])).toBe(0);
  });
});

describe('maxBid', () => {
  it('keeps back the cheapest price for every minimum-squad slot still to fill', () => {
    // Empty squad, needs 4: this buy plus 3 more at 50 each are reserved.
    expect(maxBid(rules, { spent: 0, squadSize: 0 }, 50)).toBe(1000 - 3 * 50);
  });
  it('stops reserving once the minimum squad is reached', () => {
    expect(maxBid(rules, { spent: 600, squadSize: 4 }, 50)).toBe(400);
  });
  it('is 0 when the squad is full', () => {
    expect(maxBid(rules, { spent: 100, squadSize: 6 }, 50)).toBe(0);
  });
  it('never goes negative', () => {
    expect(maxBid(rules, { spent: 990, squadSize: 1 }, 50)).toBe(0);
  });
  it('lets the last needed slot spend everything left', () => {
    expect(maxBid(rules, { spent: 700, squadSize: 3 }, 50)).toBe(300);
  });
});

describe('nextBidAmount', () => {
  it('opens at the base price', () => {
    expect(nextBidAmount(80, null, 10)).toBe(80);
  });
  it('adds one increment to the standing bid', () => {
    expect(nextBidAmount(80, 120, 10)).toBe(130);
  });
});

describe('bidError', () => {
  const ok = { amount: 100, basePrice: 80, currentBid: null, ownerIsCurrentBidder: false, ownerMaxBid: 500 };

  it('accepts a valid opening bid', () => {
    expect(bidError(ok)).toBeNull();
  });
  it('rejects an opening bid under the base price', () => {
    expect(bidError({ ...ok, amount: 70 })).toMatch(/base price/);
  });
  it('rejects a bid that does not beat the standing bid', () => {
    expect(bidError({ ...ok, currentBid: 100 })).toMatch(/higher than 100/);
  });
  it('rejects the owner who already leads', () => {
    expect(bidError({ ...ok, currentBid: 90, ownerIsCurrentBidder: true })).toMatch(/already/);
  });
  it('rejects a bid above the owner limit', () => {
    expect(bidError({ ...ok, amount: 600 })).toMatch(/most they can bid is 500/);
  });
  it('explains when the owner cannot bid at all', () => {
    expect(bidError({ ...ok, ownerMaxBid: 0 })).toMatch(/can’t bid/);
  });
  it('rejects non-whole amounts', () => {
    expect(bidError({ ...ok, amount: 99.5 })).toMatch(/whole number/);
  });
});
