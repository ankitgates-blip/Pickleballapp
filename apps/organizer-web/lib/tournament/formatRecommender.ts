import type { TournamentFormat } from './formats';

export type PlayStyle = 'social' | 'competitive';

export type FormatAdvice = {
  format: TournamentFormat;
  reason: string;
  // How a typical round fills the courts, e.g. "8 play each round, 2 sit out".
  courtNote: string;
};

const LEAGUE_PLAYOFFS_MAX_TEAMS = 8;

// Suggests a format from what an organizer knows before anyone signs up: roughly how
// many players, how many courts, and whether the night is about mixing or about a
// fixed-partner competition. Only formats that the bracket page fully runs are offered.
export function recommendFormat(players: number, courts: number, style: PlayStyle): FormatAdvice | null {
  if (!Number.isFinite(players) || !Number.isFinite(courts) || players < 4 || courts < 1) return null;

  const playing = Math.min(courts, Math.floor(players / 4)) * 4;
  const sitting = players - playing;
  const courtNote =
    sitting === 0
      ? `All ${players} play every round.`
      : `${playing} play each round and ${sitting} sit out, taking turns.`;

  if (style === 'social') {
    if (players % 4 === 0 && players / 4 <= courts) {
      return {
        format: 'up_and_down_the_river',
        reason: 'Partners change every round and winners move up a court, so everyone mixes and nobody sits out.',
        courtNote,
      };
    }
    return {
      format: 'popcorn',
      reason: 'Partners and opponents rotate every round, and it works with any number of players.',
      courtNote,
    };
  }

  const teams = Math.floor(players / 2);
  const oddNote = players % 2 === 1 ? ' With an odd number, one player needs a partner or sits out.' : '';
  if (teams <= 3) {
    return {
      format: 'double_header',
      reason: `With ${teams} teams, playing everyone twice gives each team enough games.${oddNote}`,
      courtNote,
    };
  }
  if (teams <= LEAGUE_PLAYOFFS_MAX_TEAMS) {
    return {
      format: 'league_playoffs',
      reason: `${teams} fixed teams play a league, then the top 4 play semifinals and a final.${oddNote}`,
      courtNote,
    };
  }
  return {
    format: 'gauntlet',
    reason: `${teams} teams is too many for everyone to play everyone in one session. In Gauntlet, winners face winners each round, so the best rise to the top quickly.`,
    courtNote,
  };
}
