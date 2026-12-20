// Read-only league table and fixtures for an auction league, shared by the
// organiser's matches page and the public page.
import { cardClass } from '@/app/components/ui';
import { computeTeamStandings, tieResult, type Tie } from '@/lib/auction/standings';
import type { TieGameRow } from '@/lib/auction/loadMatches';

type Team = { id: string; teamName: string };

export function TeamStandingsTable({ teams, ties, games }: { teams: Team[]; ties: Tie[]; games: TieGameRow[] }) {
  const table = computeTeamStandings(teams.map((t) => t.id), ties, games);
  const nameOf = (id: string) => teams.find((t) => t.id === id)?.teamName ?? '';
  return (
    <div className={`${cardClass} !p-0 overflow-x-auto`}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-ink-muted border-b border-line">
            <th className="px-4 py-3 font-bold">#</th>
            <th className="px-2 py-3 font-bold">Team</th>
            <th className="px-2 py-3 font-bold text-center">P</th>
            <th className="px-2 py-3 font-bold text-center">W</th>
            <th className="px-2 py-3 font-bold text-center">D</th>
            <th className="px-2 py-3 font-bold text-center">L</th>
            <th className="px-2 py-3 font-bold text-center">Games</th>
            <th className="px-4 py-3 font-bold text-right">Pts</th>
          </tr>
        </thead>
        <tbody>
          {table.map((row, i) => (
            <tr key={row.ownerId} className={`border-b border-line last:border-0 ${i === 0 && row.played > 0 ? 'bg-accent/10' : ''}`}>
              <td className="px-4 py-3 font-bold text-ink-muted">{i + 1}</td>
              <td className="px-2 py-3 font-bold text-ink">{nameOf(row.ownerId)}</td>
              <td className="px-2 py-3 text-center tabular-nums">{row.played}</td>
              <td className="px-2 py-3 text-center tabular-nums">{row.won}</td>
              <td className="px-2 py-3 text-center tabular-nums">{row.drawn}</td>
              <td className="px-2 py-3 text-center tabular-nums">{row.lost}</td>
              <td className="px-2 py-3 text-center tabular-nums text-ink-muted">
                {row.gamesFor}–{row.gamesAgainst}
              </td>
              <td className="px-4 py-3 text-right font-extrabold tabular-nums text-accent">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TieScoreline({ tie, games, teams }: { tie: Tie; games: TieGameRow[]; teams: Team[] }) {
  const r = tieResult(games.filter((g) => g.tieId === tie.id));
  const nameOf = (id: string) => teams.find((t) => t.id === id)?.teamName ?? '';
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={`flex-1 min-w-0 truncate font-bold ${r.winner === 'home' ? 'text-accent' : 'text-ink'}`}>{nameOf(tie.homeOwnerId)}</span>
      <span className="shrink-0 font-heading font-extrabold text-xl tabular-nums text-ink">
        {r.played > 0 ? `${r.homeGames} – ${r.awayGames}` : 'vs'}
      </span>
      <span className={`flex-1 min-w-0 truncate text-right font-bold ${r.winner === 'away' ? 'text-accent' : 'text-ink'}`}>{nameOf(tie.awayOwnerId)}</span>
    </div>
  );
}
