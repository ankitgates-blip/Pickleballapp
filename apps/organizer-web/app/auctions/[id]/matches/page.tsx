import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOrganizer } from '@/lib/supabase/requireOrganizer';
import OrganizerShell from '@/app/components/OrganizerShell';
import AlertBanner from '@/app/components/AlertBanner';
import SaveButton from '@/app/components/SaveButton';
import { accentButtonClass, actionCardClass, cardClass, headingClass, inputClass, linkClass, outlineButtonClass } from '@/app/components/ui';
import { loadAuction } from '@/lib/auction/load';
import { loadAuctionMatches } from '@/lib/auction/loadMatches';
import { tieResult } from '@/lib/auction/standings';
import { TeamStandingsTable, TieScoreline } from '../../MatchesBoard';
import { clearFixtures, generateFixtures, saveTieGame } from '../../actions';

const sectionTitle = 'font-heading font-bold text-lg text-ink uppercase tracking-wide';

export default async function AuctionMatchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const { supabase, organizer, role } = await requireOrganizer();

  const auction = await loadAuction(supabase, id);
  if (!auction || auction.league.organizer_id !== organizer.id) notFound();
  const { league, owners, players } = auction;
  const { ties, games } = await loadAuctionMatches(supabase, id);

  const teams = owners.map((o) => ({ id: o.id, teamName: o.team_name }));
  const squadOf = (ownerId: string) =>
    players.filter((p) => p.status === 'sold' && p.owner_id === ownerId).sort((a, b) => a.name.localeCompare(b.name));
  const rounds = [...new Set(ties.map((t) => t.round))];
  const anyScored = games.some((g) => g.status === 'complete');

  function LineupSelect({ name, ownerId, value }: { name: string; ownerId: string; value: string | null }) {
    return (
      <select name={name} defaultValue={value ?? ''} aria-label="Player" className={`${inputClass} !py-1.5 !text-xs`}>
        <option value="">Player…</option>
        {squadOf(ownerId).map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
    );
  }

  return (
    <OrganizerShell organizerName={organizer.name} role={role}>
      <Link href={`/auctions/${id}/room`} className={`${linkClass} text-sm`}>← Auction room</Link>
      <h1 className={`text-2xl ${headingClass} mt-2 mb-1`}>{league.name} matches</h1>
      <p className="text-sm text-ink-muted mb-6">
        Teams meet in ties of several doubles games. Winning a tie is worth 2 points, a drawn tie 1. Ties
        are ranked by points, then game difference, then rally-point difference.
      </p>

      {error && <AlertBanner tone="error" className="mb-4">{error}</AlertBanner>}

      {league.status !== 'complete' && ties.length === 0 && (
        <AlertBanner tone="info" className="mb-6">
          Finish the auction first, so the squads are final. Then come back here to make the fixtures.
        </AlertBanner>
      )}

      {league.status === 'complete' && ties.length === 0 && (
        <form action={generateFixtures.bind(null, id)} className={`${actionCardClass} mb-6`}>
          <h2 className={`${sectionTitle} mb-4`}>Make the fixtures</h2>
          <div className="grid gap-4 sm:grid-cols-2 mb-4">
            <label>
              <span className="block text-xs font-bold uppercase tracking-wide text-ink-muted mb-1.5">Doubles games per tie</span>
              <input name="gamesPerTie" type="number" inputMode="numeric" min={1} max={9} step={1} defaultValue={league.games_per_tie} className={inputClass} />
            </label>
            <label>
              <span className="block text-xs font-bold uppercase tracking-wide text-ink-muted mb-1.5">Each pair of teams meets</span>
              <select name="legs" defaultValue="1" className={inputClass}>
                <option value="1">Once</option>
                <option value="2">Twice (home and away)</option>
              </select>
            </label>
          </div>
          <p className="text-xs text-ink-muted mb-4">An odd number of games avoids drawn ties.</p>
          <SaveButton className={accentButtonClass} pendingLabel="Making fixtures…">
            Make round-robin fixtures for {owners.length} teams
          </SaveButton>
        </form>
      )}

      {ties.length > 0 && (
        <>
          <h2 className={`${sectionTitle} mb-3`}>Table</h2>
          <div className="mb-8">
            <TeamStandingsTable teams={teams} ties={ties} games={games} />
          </div>

          {rounds.map((round) => (
            <section key={round} className="mb-8">
              <h2 className={`${sectionTitle} mb-3`}>Round {round}</h2>
              <div className="space-y-4">
                {ties
                  .filter((t) => t.round === round)
                  .map((tie) => {
                    const tieGames = games.filter((g) => g.tieId === tie.id);
                    const result = tieResult(tieGames);
                    return (
                      <div key={tie.id} className={cardClass}>
                        <TieScoreline tie={tie} games={games} teams={teams} />
                        {result.winner && result.winner !== 'draw' && !result.complete && (
                          <p className="text-xs text-accent mt-1 text-center">Tie decided. Remaining games are for pride.</p>
                        )}
                        <div className="mt-4 space-y-3">
                          {tieGames.map((g) => (
                            <form
                              key={g.id}
                              id={`game-${g.id}`}
                              action={saveTieGame.bind(null, id, g.id)}
                              className="rounded-xl bg-surface-2 border border-line p-3"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold uppercase text-ink-muted w-14 shrink-0">Game {g.gameNo}</span>
                                <input
                                  name="homeScore"
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  step={1}
                                  defaultValue={g.homeScore ?? ''}
                                  aria-label="Home score"
                                  className={`${inputClass} !w-16 text-center`}
                                />
                                <span className="text-ink-muted">–</span>
                                <input
                                  name="awayScore"
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  step={1}
                                  defaultValue={g.awayScore ?? ''}
                                  aria-label="Away score"
                                  className={`${inputClass} !w-16 text-center`}
                                />
                                <span className="flex-1" />
                                <SaveButton className={`${outlineButtonClass} !px-3 !py-2`} pendingLabel="…">
                                  {g.status === 'complete' ? 'Update' : 'Save'}
                                </SaveButton>
                              </div>
                              <details className="mt-2">
                                <summary className="text-xs text-ink-muted cursor-pointer">Line-ups (optional)</summary>
                                <div className="grid grid-cols-2 gap-2 mt-2">
                                  <LineupSelect name="home1" ownerId={tie.homeOwnerId} value={g.homePlayer1Id} />
                                  <LineupSelect name="away1" ownerId={tie.awayOwnerId} value={g.awayPlayer1Id} />
                                  <LineupSelect name="home2" ownerId={tie.homeOwnerId} value={g.homePlayer2Id} />
                                  <LineupSelect name="away2" ownerId={tie.awayOwnerId} value={g.awayPlayer2Id} />
                                </div>
                              </details>
                            </form>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>
          ))}

          {!anyScored && (
            <form action={clearFixtures.bind(null, id)}>
              <SaveButton className="text-sm text-loss font-semibold" pendingLabel="Clearing…">
                Clear fixtures and start again
              </SaveButton>
            </form>
          )}
        </>
      )}
    </OrganizerShell>
  );
}
