// Matches between auction teams. Two teams meet in a "tie" of several doubles
// games; the team that wins more games wins the tie. Ties won are worth 2 points, a
// drawn tie (possible with an even number of games) 1 point each.
import { generateRoundRobin } from '@/lib/tournament/roundRobin';

export type TieGame = {
  tieId: string;
  homeScore: number | null;
  awayScore: number | null;
  status: 'pending' | 'complete';
};

export type Tie = { id: string; round: number; homeOwnerId: string; awayOwnerId: string };

export type TieResult = {
  homeGames: number;
  awayGames: number;
  homePoints: number;
  awayPoints: number;
  played: number;
  total: number;
  /** Every game in the tie has a score. */
  complete: boolean;
  winner: 'home' | 'away' | 'draw' | null;
};

export function tieResult(games: TieGame[]): TieResult {
  let homeGames = 0;
  let awayGames = 0;
  let homePoints = 0;
  let awayPoints = 0;
  let played = 0;
  for (const g of games) {
    if (g.status !== 'complete' || g.homeScore === null || g.awayScore === null) continue;
    played += 1;
    homePoints += g.homeScore;
    awayPoints += g.awayScore;
    if (g.homeScore > g.awayScore) homeGames += 1;
    else if (g.awayScore > g.homeScore) awayGames += 1;
  }
  const complete = games.length > 0 && played === games.length;
  // A tie is decided once one side can't be caught, even before every game is played.
  const remaining = games.length - played;
  let winner: TieResult['winner'] = null;
  if (homeGames > awayGames + remaining) winner = 'home';
  else if (awayGames > homeGames + remaining) winner = 'away';
  else if (complete) winner = homeGames === awayGames ? 'draw' : homeGames > awayGames ? 'home' : 'away';
  return { homeGames, awayGames, homePoints, awayPoints, played, total: games.length, complete, winner };
}

export type TeamStanding = {
  ownerId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  gamesFor: number;
  gamesAgainst: number;
  pointsFor: number;
  pointsAgainst: number;
};

/**
 * League table. Only ties with every game scored count. Sorted by points, then game
 * difference, then rally-point difference, then games won.
 */
export function computeTeamStandings(ownerIds: string[], ties: Tie[], games: TieGame[]): TeamStanding[] {
  const rows = new Map<string, TeamStanding>(
    ownerIds.map((id) => [
      id,
      { ownerId: id, played: 0, won: 0, drawn: 0, lost: 0, points: 0, gamesFor: 0, gamesAgainst: 0, pointsFor: 0, pointsAgainst: 0 },
    ])
  );

  for (const tie of ties) {
    const result = tieResult(games.filter((g) => g.tieId === tie.id));
    if (!result.complete) continue;
    const home = rows.get(tie.homeOwnerId);
    const away = rows.get(tie.awayOwnerId);
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;
    home.gamesFor += result.homeGames;
    home.gamesAgainst += result.awayGames;
    away.gamesFor += result.awayGames;
    away.gamesAgainst += result.homeGames;
    home.pointsFor += result.homePoints;
    home.pointsAgainst += result.awayPoints;
    away.pointsFor += result.awayPoints;
    away.pointsAgainst += result.homePoints;

    if (result.winner === 'home') {
      home.won += 1;
      home.points += 2;
      away.lost += 1;
    } else if (result.winner === 'away') {
      away.won += 1;
      away.points += 2;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  return [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.gamesFor - b.gamesAgainst - (a.gamesFor - a.gamesAgainst) ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst) ||
      b.gamesFor - a.gamesFor
  );
}

/**
 * Round-robin fixtures: every team plays every other team once per leg (twice when
 * `legs` is 2, with home and away swapped). Byes are dropped.
 */
export function generateTieFixtures(ownerIds: string[], legs: 1 | 2 = 1): Omit<Tie, 'id'>[] {
  const firstLeg = generateRoundRobin(ownerIds)
    .filter((p): p is typeof p & { teamBId: string } => p.teamBId !== null)
    .map((p) => ({ round: p.round, homeOwnerId: p.teamAId, awayOwnerId: p.teamBId }));
  if (legs === 1) return firstLeg;
  const rounds = Math.max(0, ...firstLeg.map((t) => t.round));
  return [
    ...firstLeg,
    ...firstLeg.map((t) => ({ round: t.round + rounds, homeOwnerId: t.awayOwnerId, awayOwnerId: t.homeOwnerId })),
  ];
}
