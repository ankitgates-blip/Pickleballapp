import { describe, it, expect } from 'vitest';
import { computeTeamStandings, generateTieFixtures, tieResult, type TieGame } from './standings';

const g = (tieId: string, home: number | null, away: number | null): TieGame => ({
  tieId,
  homeScore: home,
  awayScore: away,
  status: home === null ? 'pending' : 'complete',
});

describe('tieResult', () => {
  it('counts games won and rally points', () => {
    const r = tieResult([g('t', 11, 5), g('t', 7, 11), g('t', 11, 9)]);
    expect(r).toMatchObject({ homeGames: 2, awayGames: 1, homePoints: 29, awayPoints: 25, complete: true, winner: 'home' });
  });
  it('decides a tie early once it cannot be caught', () => {
    expect(tieResult([g('t', 11, 5), g('t', 11, 3), g('t', null, null)]).winner).toBe('home');
  });
  it('has no winner while it is still open', () => {
    expect(tieResult([g('t', 11, 5), g('t', null, null), g('t', null, null)]).winner).toBeNull();
  });
  it('can be drawn with an even number of games', () => {
    expect(tieResult([g('t', 11, 5), g('t', 5, 11)]).winner).toBe('draw');
  });
});

describe('computeTeamStandings', () => {
  const ties = [
    { id: 't1', round: 1, homeOwnerId: 'A', awayOwnerId: 'B' },
    { id: 't2', round: 2, homeOwnerId: 'B', awayOwnerId: 'C' },
    { id: 't3', round: 3, homeOwnerId: 'C', awayOwnerId: 'A' },
  ];
  it('ranks by points, then game difference', () => {
    const games = [
      g('t1', 11, 2), g('t1', 11, 3), g('t1', 4, 11), // A 2-1 B
      g('t2', 11, 9), g('t2', 11, 9), g('t2', 11, 9), // B 3-0 C
      g('t3', null, null), // C v A not finished: doesn't count
    ];
    const table = computeTeamStandings(['A', 'B', 'C'], ties, games);
    expect(table.map((r) => r.ownerId)).toEqual(['B', 'A', 'C']);
    expect(table[0]).toMatchObject({ played: 2, won: 1, lost: 1, points: 2, gamesFor: 4, gamesAgainst: 2 });
    expect(table[1]).toMatchObject({ played: 1, won: 1, points: 2 });
    expect(table[2]).toMatchObject({ played: 1, lost: 1, points: 0 });
  });
  it('gives a point each for a drawn tie', () => {
    const table = computeTeamStandings(['A', 'B'], [ties[0]], [g('t1', 11, 5), g('t1', 5, 11)]);
    expect(table.every((r) => r.points === 1 && r.drawn === 1)).toBe(true);
  });
});

describe('generateTieFixtures', () => {
  it('pairs every team once, skipping byes', () => {
    const fixtures = generateTieFixtures(['A', 'B', 'C']);
    expect(fixtures).toHaveLength(3);
    const pairs = fixtures.map((f) => [f.homeOwnerId, f.awayOwnerId].sort().join(''));
    expect(new Set(pairs)).toEqual(new Set(['AB', 'AC', 'BC']));
  });
  it('adds a reversed second leg', () => {
    const fixtures = generateTieFixtures(['A', 'B'], 2);
    expect(fixtures).toEqual([
      { round: 1, homeOwnerId: 'A', awayOwnerId: 'B' },
      { round: 2, homeOwnerId: 'B', awayOwnerId: 'A' },
    ]);
  });
});
