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
import { BidHistory, OnTheBlock, PursesTable, SquadsGrid } from '../../AuctionBoard';
import { TIER_LABEL } from '@/lib/auction/tiers';
import SquadsShareCard from '../../SquadsShareCard';
import ShareAuctionLink from './ShareAuctionLink';
import OwnerBidLinks from './OwnerBidLinks';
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
  setCallStage,
  setOwnerBidding,
  undoLastBid,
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
  const { league, owners, players, bids } = auction;

  const view = buildAuctionView(league, owners, players, bids);
  const { data: tokenRows } = await supabase.rpc('auction_owner_links', { p_league_id: id });
  const ownerLinks = owners.map((o) => ({
    ownerId: o.id,
    teamName: o.team_name,
    ownerName: o.name,
    token: ((tokenRows ?? []) as { owner_id: string; bid_token: string }[]).find((t) => t.owner_id === o.id)?.bid_token ?? '',
  })).filter((l) => l.token);
  const nextSetLabel = view.currentSet ? (view.currentSet.tier ? TIER_LABEL[view.currentSet.tier] : 'Unbanded') : null;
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
        <a href={`/a/${id}/screen`} target="_blank" rel="noopener" className={`${outlineButtonClass} !px-3 !py-2`}>
          Big screen
        </a>
        {league.status === 'complete' && (
          <Link href={`/auctions/${id}/matches`} className={`${accentButtonClass} !px-3 !py-2`}>Matches</Link>
        )}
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
          <OnTheBlock view={view} currency={league.currency} callStage={league.call_stage} />
          {view.bids.length > 0 && (
            <div className="mt-4 rounded-xl bg-surface-2 border border-line px-3 py-2">
              <div className="text-xs font-bold uppercase tracking-wide text-ink-muted mb-1">Bids</div>
              <BidHistory view={view} currency={league.currency} limit={4} />
            </div>
          )}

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
                <div className="flex w-full gap-2">
                  {[1, 2].map((stage) => (
                    <form key={stage} action={setCallStage.bind(null, id, stage)} className="flex-1">
                      <SaveButton
                        className={`${outlineButtonClass} w-full ${league.call_stage === stage ? '!border-warn !text-warn' : ''}`}
                        pendingLabel="…"
                      >
                        {stage === 1 ? 'Going once' : 'Going twice'}
                      </SaveButton>
                    </form>
                  ))}
                  <form action={undoLastBid.bind(null, id)}>
                    <SaveButton className={outlineButtonClass} pendingLabel="…">Undo bid</SaveButton>
                  </form>
                </div>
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
              {nextSetLabel && (
                <p className="text-sm text-ink-muted mb-3">
                  Current set: <span className="font-bold text-ink">{nextSetLabel}</span> · {view.currentSet!.left} left in this set,{' '}
                  {view.available.length} in the pool
                </p>
              )}
              <form action={putPlayerUp.bind(null, id)} className="mb-3">
                <SaveButton className={`${accentButtonClass} w-full`} pendingLabel="Picking…">
                  Next {nextSetLabel ?? ''} player at random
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

      {league.status !== 'setup' && ownerLinks.length > 0 && (
        <details className={`${cardClass} mb-6`} open={league.owner_bidding}>
          <summary className="cursor-pointer font-heading font-bold text-ink uppercase tracking-wide">
            Owners bid from their phones {league.owner_bidding ? '· on' : '· off'}
          </summary>
          <p className="text-sm text-ink-muted mt-3 mb-3">
            Send each owner their private link. While this is on, they can bid from their own phone, and the same
            budget rules apply. You still sell, pass and undo from here.
          </p>
          <form action={setOwnerBidding.bind(null, id, !league.owner_bidding)} className="mb-4">
            <SaveButton className={league.owner_bidding ? outlineButtonClass : accentButtonClass} pendingLabel="…">
              {league.owner_bidding ? 'Turn phone bidding off' : 'Turn phone bidding on'}
            </SaveButton>
          </form>
          <OwnerBidLinks leagueId={id} leagueName={league.name} links={ownerLinks} />
        </details>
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

      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-heading font-bold text-lg text-ink uppercase tracking-wide">Squads</h2>
        {view.sold.length > 0 && (
          <SquadsShareCard
            leagueName={league.name}
            currency={league.currency}
            teams={view.owners.map((o) => ({
              teamName: o.teamName,
              ownerName: o.name,
              spent: o.spent,
              remaining: o.remaining,
              players: o.squad.map((p) => ({ name: p.name, price: p.sold_price ?? 0, retained: p.retained })),
            }))}
          />
        )}
      </div>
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
