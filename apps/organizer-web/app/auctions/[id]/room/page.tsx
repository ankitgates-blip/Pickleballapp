import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOrganizer } from '@/lib/supabase/requireOrganizer';
import OrganizerShell from '@/app/components/OrganizerShell';
import AlertBanner from '@/app/components/AlertBanner';
import SaveButton from '@/app/components/SaveButton';
import PersonAvatar from '@/app/components/PersonAvatar';
import {
  accentButtonClass,
  actionCardClass,
  cardClass,
  headingClass,
  inputClass,
  linkClass,
  outlineButtonClass,
  pillClass,
  sectionKickerClass,
} from '@/app/components/ui';
import { loadAuction } from '@/lib/auction/load';
import { AUCTION_STATUS_LABEL, buildAuctionView, formatMoney } from '@/lib/auction/view';
import { OnTheBlock, PursesTable, SquadsGrid } from '../../AuctionBoard';
import ShareAuctionLink from './ShareAuctionLink';
import {
  bringBackUnsold,
  finishAuction,
  passCurrentPlayer,
  placeBid,
  placeCustomBid,
  putPlayerUp,
  reopenAuction,
  resetBidding,
  sellCurrentPlayer,
  undoSale,
  withdrawCurrentPlayer,
} from '../../actions';

export default async function AuctionRoomPage({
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

  const view = buildAuctionView(league, owners, players);
  const money = (n: number) => formatMoney(n, league.currency);
  const isLive = league.status === 'live';
  const leader = view.owners.find((o) => o.id === view.currentBidderId);

  return (
    <OrganizerShell organizerName={organizer.name} role={role}>
      <Link href={`/auctions/${id}`} className={`${linkClass} text-sm`}>← Setup and player pool</Link>
      <div className="flex items-center justify-between gap-3 mt-2 mb-2">
        <h1 className={`text-2xl ${headingClass} truncate`}>{league.name}</h1>
        <span className={`${pillClass} ${isLive ? 'bg-accent text-on-accent' : 'bg-navy-tint text-ink-muted'}`}>
          {AUCTION_STATUS_LABEL[league.status]}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <ShareAuctionLink leagueId={id} leagueName={league.name} />
        <span className="text-xs text-ink-muted">
          {view.sold.length} sold · {view.available.length + (view.onBlock ? 1 : 0)} in pool · {view.unsold.length} unsold
        </span>
      </div>

      {error && <AlertBanner tone="error" className="mb-4">{error}</AlertBanner>}

      {league.status === 'setup' && (
        <AlertBanner tone="info" className="mb-6">
          The auction hasn’t started yet. <Link href={`/auctions/${id}`} className={linkClass}>Finish setup</Link> first.
        </AlertBanner>
      )}

      {/* The block: bidding on the current player */}
      {isLive && view.onBlock && (
        <section className={`${actionCardClass} mb-6`}>
          <OnTheBlock view={view} currency={league.currency} />

          <div className="grid grid-cols-2 gap-2 mt-5">
            {view.owners.map((o) => {
              const leading = o.id === view.currentBidderId;
              const canBid = !leading && view.nextBid !== null && view.nextBid <= o.maxBid;
              return (
                <form key={o.id} action={placeBid.bind(null, id, o.id)}>
                  <button
                    type="submit"
                    disabled={!canBid}
                    className={`w-full rounded-xl border px-3 py-3 text-left transition-colors disabled:cursor-not-allowed ${
                      leading
                        ? 'border-accent bg-accent/15'
                        : canBid
                          ? 'border-line bg-surface-2 hover:border-accent/70'
                          : 'border-line bg-surface-2 opacity-50'
                    }`}
                  >
                    <div className="font-bold text-ink text-sm truncate">{o.teamName}</div>
                    <div className="text-xs text-ink-muted">
                      {leading ? 'Leading' : canBid ? `Bid ${money(view.nextBid!)}` : o.maxBid === 0 ? 'Can’t bid' : `Max ${money(o.maxBid)}`}
                    </div>
                  </button>
                </form>
              );
            })}
          </div>

          <form action={placeCustomBid.bind(null, id)} className="flex gap-2 mt-3">
            <select name="ownerId" required defaultValue="" aria-label="Owner" className={`${inputClass} !w-auto flex-1`}>
              <option value="" disabled>Jump bid by…</option>
              {view.owners.map((o) => (
                <option key={o.id} value={o.id}>{o.teamName}</option>
              ))}
            </select>
            <input
              name="amount"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              required
              placeholder="Amount"
              aria-label="Bid amount"
              className={`${inputClass} !w-28`}
            />
            <SaveButton className={outlineButtonClass} pendingLabel="…">Bid</SaveButton>
          </form>

          <div className="flex flex-wrap gap-2 mt-5 pt-5 border-t border-line">
            {leader ? (
              <>
                <form action={sellCurrentPlayer.bind(null, id)} className="flex-1">
                  <SaveButton className={`${accentButtonClass} w-full`} pendingLabel="Selling…">
                    SOLD to {leader.teamName} for {money(view.currentBid!)}
                  </SaveButton>
                </form>
                <form action={resetBidding.bind(null, id)}>
                  <SaveButton className={outlineButtonClass} pendingLabel="…">Reset bids</SaveButton>
                </form>
              </>
            ) : (
              <>
                <form action={passCurrentPlayer.bind(null, id)} className="flex-1">
                  <SaveButton className={`${outlineButtonClass} w-full`} pendingLabel="…">No bids: unsold</SaveButton>
                </form>
                <form action={withdrawCurrentPlayer.bind(null, id)}>
                  <SaveButton className={outlineButtonClass} pendingLabel="…">Back to pool</SaveButton>
                </form>
              </>
            )}
          </div>
        </section>
      )}

      {/* Between players: pick who goes up next */}
      {isLive && !view.onBlock && (
        <section className={`${actionCardClass} mb-6`}>
          <div className={sectionKickerClass}>
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden /> Next player
          </div>
          {view.available.length > 0 ? (
            <>
              <form action={putPlayerUp.bind(null, id)} className="mb-3">
                <SaveButton className={`${accentButtonClass} w-full`} pendingLabel="Picking…">
                  Random player ({view.available.length} left)
                </SaveButton>
              </form>
              <form action={putPlayerUp.bind(null, id)} className="flex gap-2">
                <select name="playerId" required defaultValue="" aria-label="Player" className={`${inputClass} flex-1`}>
                  <option value="" disabled>Or choose a player…</option>
                  {view.available.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {money(p.base_price)}
                    </option>
                  ))}
                </select>
                <SaveButton className={outlineButtonClass} pendingLabel="…">Put up</SaveButton>
              </form>
            </>
          ) : (
            <p className="text-sm text-ink mb-3">Everyone in the pool has had their turn.</p>
          )}

          <div className="flex flex-wrap gap-2 mt-4">
            {view.unsold.length > 0 && (
              <form action={bringBackUnsold.bind(null, id)}>
                <SaveButton className={outlineButtonClass} pendingLabel="…">
                  Bring back {view.unsold.length} unsold
                </SaveButton>
              </form>
            )}
            <form action={finishAuction.bind(null, id)}>
              <SaveButton className={outlineButtonClass} pendingLabel="…">Finish auction</SaveButton>
            </form>
          </div>
        </section>
      )}

      {league.status === 'complete' && (
        <section className={`${cardClass} mb-6 flex flex-wrap items-center justify-between gap-3`}>
          <span className="text-sm text-ink">The auction is finished and the squads are final.</span>
          <form action={reopenAuction.bind(null, id)}>
            <SaveButton className={outlineButtonClass} pendingLabel="…">Reopen auction</SaveButton>
          </form>
        </section>
      )}

      <h2 className="font-heading font-bold text-lg text-ink uppercase tracking-wide mb-3">Purses</h2>
      <div className="mb-8">
        <PursesTable view={view} currency={league.currency} showMaxBid={isLive} />
        {isLive && (
          <p className="text-xs text-ink-muted mt-2">
            Max bid keeps back enough for each owner to still reach {view.rules.minSquad} players at the cheapest base price left.
          </p>
        )}
      </div>

      <h2 className="font-heading font-bold text-lg text-ink uppercase tracking-wide mb-3">Squads</h2>
      <div className="mb-8">
        <SquadsGrid
          view={view}
          currency={league.currency}
          renderAction={(p) => (
            <form action={undoSale.bind(null, id, p.id)}>
              <SaveButton className="text-xs text-ink-muted hover:text-loss font-semibold" pendingLabel="…" ariaLabel={`Undo sale of ${p.name}`}>
                Undo
              </SaveButton>
            </form>
          )}
        />
      </div>

      {view.unsold.length > 0 && (
        <>
          <h2 className="font-heading font-bold text-lg text-ink uppercase tracking-wide mb-3">Unsold</h2>
          <ul className="flex flex-wrap gap-2 mb-8">
            {view.unsold.map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-full border border-line bg-surface pl-1 pr-3 py-1 text-sm text-ink">
                <PersonAvatar photoUrl={p.photo_url} name={p.name} size={24} />
                {p.name}
              </li>
            ))}
          </ul>
        </>
      )}
    </OrganizerShell>
  );
}
