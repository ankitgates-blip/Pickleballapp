import { describe, it, expect } from 'vitest';
import { computeSkillRatings, skillScore, skillStars, skillRatingLabel, START_ELO } from './skillRating';
import type { RawMatch, RawTeam } from './types';

const team = (id: string, p1: string, p2: string): RawTeam => ({ id, tournamentId: 't', player1PersonId: p1, player2PersonId: p2 });
const match = (a: string, b: string, scoreA: number, scoreB: number, date = '2026-01-01', round = 1): RawMatch => ({
  tournamentId: 't',
  tournamentDate: date,
  round,
  venueName: '',
  teamAId: a,
  teamBId: b,
  scoreA,
  scoreB,
  status: 'complete',
});

describe('computeSkillRatings', () => {
  const teams = [team('AB', 'a', 'b'), team('CD', 'c', 'd'), team('AC', 'a', 'c'), team('BD', 'b', 'd')];

  it('moves winners up and losers down by the same amount', () => {
    const r = computeSkillRatings([match('AB', 'CD', 11, 5)], teams);
    expect(r.get('a')!.elo).toBeGreaterThan(START_ELO);
    expect(r.get('c')!.elo).toBeLessThan(START_ELO);
    expect(r.get('a')!.elo - START_ELO).toBeCloseTo(START_ELO - r.get('c')!.elo);
    expect(r.get('a')!.games).toBe(1);
  });

  it('rewards an upset more than an expected win', () => {
    // a and b build up a lead first, then c beats a strong pair.
    const history = [match('AB', 'CD', 11, 3, '2026-01-01', 1), match('AB', 'CD', 11, 3, '2026-01-01', 2)];
    const before = computeSkillRatings(history, teams);
    const afterExpected = computeSkillRatings([...history, match('AB', 'CD', 11, 3, '2026-01-02')], teams);
    const afterUpset = computeSkillRatings([...history, match('AB', 'CD', 3, 11, '2026-01-02')], teams);
    const expectedGain = afterExpected.get('a')!.elo - before.get('a')!.elo;
    const upsetGain = afterUpset.get('c')!.elo - before.get('c')!.elo;
    expect(upsetGain).toBeGreaterThan(expectedGain);
  });

  it('replays matches oldest first whatever order they arrive in', () => {
    const ms = [match('AB', 'CD', 11, 4, '2026-02-01'), match('AC', 'BD', 11, 9, '2026-01-01'), match('AB', 'CD', 7, 11, '2026-01-15')];
    const forward = computeSkillRatings(ms, teams);
    const reversed = computeSkillRatings([...ms].reverse(), teams);
    expect(forward.get('a')!.elo).toBeCloseTo(reversed.get('a')!.elo);
  });

  it('ignores unfinished, tied and unknown-team matches', () => {
    const r = computeSkillRatings(
      [{ ...match('AB', 'CD', 0, 0), status: 'pending' }, match('AB', 'CD', 5, 5), match('AB', 'ZZ', 11, 2)],
      teams
    );
    expect(r.size).toBe(0);
  });
});

describe('skillScore and skillStars', () => {
  it('puts an average player at 3.00 and three stars', () => {
    expect(skillScore(START_ELO)).toBe(3);
    expect(skillStars(START_ELO)).toBe(3);
  });

  it('stays between 1 and 5', () => {
    expect(skillScore(2000)).toBe(5);
    expect(skillScore(0)).toBe(1);
    expect(skillStars(1160)).toBe(5);
    expect(skillStars(840)).toBe(1);
  });

  it('labels a player with few matches as provisional', () => {
    expect(skillRatingLabel(undefined)).toBe('No matches played yet');
    expect(skillRatingLabel({ elo: 1000, games: 2 })).toContain('provisional');
    expect(skillRatingLabel({ elo: 1080, games: 12 })).toBe('Skill 4.00 (4/5 stars)');
  });
});
