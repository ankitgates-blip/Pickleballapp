import type { RawMatch, RawTeam } from './types';

// Elo-style skill rating for doubles. Every completed match is replayed oldest
// first; a team's strength is the average of its two players' ratings, and both
// players on a team move by the same amount. Beating a stronger pair earns more
// than beating a weaker one, which a plain win rate can't tell apart.

export const START_ELO = 1000;
// Fewer matches than this and the rating is still settling, so it's shown as provisional.
export const PROVISIONAL_GAMES = 5;
const K_NEW = 40; // moves fast while a player's first few matches settle their level
const K_SETTLED = 24;

export type SkillRating = {
  elo: number;
  games: number;
};

const STAGE_RANK: Record<string, number> = { league: 0, semifinal: 1, final: 2 };

function compareOldestFirst(a: RawMatch, b: RawMatch): number {
  if (a.tournamentDate !== b.tournamentDate) return a.tournamentDate < b.tournamentDate ? -1 : 1;
  if (a.tournamentId !== b.tournamentId) return a.tournamentId < b.tournamentId ? -1 : 1;
  const stageDiff = (STAGE_RANK[a.stage ?? 'league'] ?? 0) - (STAGE_RANK[b.stage ?? 'league'] ?? 0);
  if (stageDiff !== 0) return stageDiff;
  return (a.round ?? 0) - (b.round ?? 0);
}

// Margin of victory nudges the change a little (11-2 says more than 11-9) without
// letting blowouts dominate.
function marginFactor(scoreFor: number, scoreAgainst: number): number {
  const margin = Math.abs(scoreFor - scoreAgainst);
  return 1 + Math.min(margin, 11) / 22; // 1.0 to 1.5
}

export function computeSkillRatings(
  matches: RawMatch[],
  teams: RawTeam[]
): Map<string, SkillRating> {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const ratings = new Map<string, SkillRating>();
  const get = (personId: string): SkillRating => {
    let r = ratings.get(personId);
    if (!r) {
      r = { elo: START_ELO, games: 0 };
      ratings.set(personId, r);
    }
    return r;
  };

  const ordered = matches
    .filter((m) => m.status === 'complete' && m.scoreA !== m.scoreB)
    .sort(compareOldestFirst);

  for (const m of ordered) {
    const teamA = teamById.get(m.teamAId);
    const teamB = teamById.get(m.teamBId);
    if (!teamA || !teamB) continue;
    const a = [get(teamA.player1PersonId), get(teamA.player2PersonId)];
    const b = [get(teamB.player1PersonId), get(teamB.player2PersonId)];
    const eloA = (a[0].elo + a[1].elo) / 2;
    const eloB = (b[0].elo + b[1].elo) / 2;
    const expectedA = 1 / (1 + 10 ** ((eloB - eloA) / 400));
    const actualA = m.scoreA > m.scoreB ? 1 : 0;
    const swing = (actualA - expectedA) * marginFactor(m.scoreA, m.scoreB);

    for (const p of a) p.elo += kFor(p) * swing;
    for (const p of b) p.elo -= kFor(p) * swing;
    for (const p of [...a, ...b]) p.games += 1;
  }

  return ratings;
}

function kFor(r: SkillRating): number {
  return r.games < PROVISIONAL_GAMES * 2 ? K_NEW : K_SETTLED;
}

// The 1.00-5.00 number shown on cards and profiles. 3.00 is an average player;
// each 80 Elo points is one step.
export function skillScore(elo: number): number {
  const score = 3 + (elo - START_ELO) / 80;
  return Math.round(Math.min(5, Math.max(1, score)) * 100) / 100;
}

export function skillStars(elo: number): 1 | 2 | 3 | 4 | 5 {
  return Math.min(5, Math.max(1, Math.round(skillScore(elo)))) as 1 | 2 | 3 | 4 | 5;
}

export function isProvisional(rating: SkillRating | undefined): boolean {
  return !rating || rating.games < PROVISIONAL_GAMES;
}

export function skillRatingLabel(rating: SkillRating | undefined): string {
  if (!rating || rating.games === 0) return 'No matches played yet';
  const score = skillScore(rating.elo).toFixed(2);
  return isProvisional(rating)
    ? `Skill ${score} (provisional, ${rating.games} of ${PROVISIONAL_GAMES} matches)`
    : `Skill ${score} (${skillStars(rating.elo)}/5 stars)`;
}
