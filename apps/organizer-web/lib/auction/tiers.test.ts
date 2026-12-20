import { describe, it, expect } from 'vitest';
import { defaultTierPrices, retentionError, suggestTiers, tierRank } from './tiers';

const rules = { kitty: 1000, minSquad: 4, maxSquad: 6, bidIncrement: 10 };

describe('defaultTierPrices', () => {
  it('scales the bands to the kitty and rounds to the bid step', () => {
    expect(defaultTierPrices(rules)).toEqual({ marquee: 150, gold: 100, silver: 60, bronze: 40 });
  });
  it('never goes below one bid step', () => {
    expect(defaultTierPrices({ ...rules, kitty: 20 }).bronze).toBe(10);
  });
});

describe('suggestTiers', () => {
  it('splits rated players by win percentage and puts unrated players in Bronze', () => {
    const players = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, winPercentage: 90 - i * 5 }));
    players.push({ id: 'new', winPercentage: null as unknown as number });
    const tiers = suggestTiers(players);
    expect(tiers.get('p0')).toBe('marquee');
    expect(tiers.get('p1')).toBe('gold');
    expect(tiers.get('p3')).toBe('gold');
    expect(tiers.get('p4')).toBe('silver');
    expect(tiers.get('p6')).toBe('silver');
    expect(tiers.get('p7')).toBe('bronze');
    expect(tiers.get('new')).toBe('bronze');
  });
  it('always names one Marquee player when anyone is rated', () => {
    expect(suggestTiers([{ id: 'a', winPercentage: 40 }, { id: 'b', winPercentage: 60 }]).get('b')).toBe('marquee');
  });
  it('handles nobody being rated', () => {
    expect(suggestTiers([{ id: 'a', winPercentage: null }]).get('a')).toBe('bronze');
  });
});

describe('tierRank', () => {
  it('orders Marquee first and no band last', () => {
    expect(tierRank('marquee')).toBeLessThan(tierRank('bronze'));
    expect(tierRank(null)).toBe(4);
  });
});

describe('retentionError', () => {
  it('allows a price the owner can afford', () => {
    expect(retentionError(rules, { spent: 0, squadSize: 0 }, 300, 40)).toBeNull();
  });
  it('blocks a price that would stop the owner filling their squad', () => {
    expect(retentionError(rules, { spent: 0, squadSize: 0 }, 900, 40)).toMatch(/at most 880/);
  });
  it('blocks a full squad', () => {
    expect(retentionError(rules, { spent: 0, squadSize: 6 }, 10, 40)).toMatch(/full/);
  });
});
