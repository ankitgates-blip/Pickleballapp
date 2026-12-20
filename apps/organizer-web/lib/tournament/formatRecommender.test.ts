import { describe, it, expect } from 'vitest';
import { recommendFormat } from './formatRecommender';

describe('recommendFormat', () => {
  it('needs at least 4 players and 1 court', () => {
    expect(recommendFormat(3, 2, 'social')).toBeNull();
    expect(recommendFormat(8, 0, 'social')).toBeNull();
  });

  it('picks Up and Down the River for a social night that fills the courts exactly', () => {
    const advice = recommendFormat(8, 2, 'social')!;
    expect(advice.format).toBe('up_and_down_the_river');
    expect(advice.courtNote).toBe('All 8 play every round.');
  });

  it('picks Popcorn for a social night with sit-outs', () => {
    const advice = recommendFormat(10, 2, 'social')!;
    expect(advice.format).toBe('popcorn');
    expect(advice.courtNote).toBe('8 play each round and 2 sit out, taking turns.');
  });

  it('scales competitive formats with the number of teams', () => {
    expect(recommendFormat(6, 2, 'competitive')!.format).toBe('double_header');
    expect(recommendFormat(12, 3, 'competitive')!.format).toBe('league_playoffs');
    expect(recommendFormat(16, 4, 'competitive')!.format).toBe('league_playoffs');
    expect(recommendFormat(20, 4, 'competitive')!.format).toBe('gauntlet');
  });

  it('mentions the odd player out for fixed teams', () => {
    expect(recommendFormat(9, 2, 'competitive')!.reason).toContain('odd number');
  });
});
