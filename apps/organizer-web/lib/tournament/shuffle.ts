export function shuffleIntoTeams(
  playerIds: string[],
  rng: () => number = Math.random
): Array<{ player1Id: string; player2Id: string }> {
  const shuffled = [...playerIds];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const teams: Array<{ player1Id: string; player2Id: string }> = [];
  for (let i = 0; i + 1 < shuffled.length; i += 2) {
    teams.push({ player1Id: shuffled[i], player2Id: shuffled[i + 1] });
  }

  return teams;
}

// Builds teams of similar overall strength: the strongest player is paired with
// the weakest, the second strongest with the second weakest, and so on. A small
// random jitter on each rating lets players of near-equal skill swap places, so
// pressing Shuffle again doesn't give the exact same teams every time. With an odd
// count, one player picked at random sits out, as with the random shuffle.
export function balancedTeams(
  playerIds: string[],
  ratingOf: (playerId: string) => number,
  rng: () => number = Math.random,
  jitter = 30
): Array<{ player1Id: string; player2Id: string }> {
  const pool = [...playerIds];
  if (pool.length % 2 === 1) {
    pool.splice(Math.floor(rng() * pool.length), 1);
  }

  const ranked = pool
    .map((id) => ({ id, score: ratingOf(id) + (rng() - 0.5) * 2 * jitter }))
    .sort((a, b) => b.score - a.score)
    .map((r) => r.id);

  const teams: Array<{ player1Id: string; player2Id: string }> = [];
  for (let i = 0; i < ranked.length / 2; i++) {
    teams.push({ player1Id: ranked[i], player2Id: ranked[ranked.length - 1 - i] });
  }
  return teams;
}
