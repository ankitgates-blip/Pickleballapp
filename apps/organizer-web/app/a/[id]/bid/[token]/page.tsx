import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import AlertBanner from '@/app/components/AlertBanner';
import SaveButton from '@/app/components/SaveButton';
import { accentButtonClass, cardClass, inputClass, outlineButtonClass } from '@/app/components/ui';
import { loadAuction } from '@/lib/auction/load';
import { buildAuctionView, formatMoney } from '@/lib/auction/view';
import { BidHistory, OnTheBlock } from '@/app/auctions/AuctionBoard';
import AutoRefresh from '../../AutoRefresh';
import { placeOwnerBid } from '../../../actions';

// An owner's private bidding page: the player on the block, their own purse and
// limit, and one big button to bid the next step. No sign-in: the link is the key.
export default async function OwnerBidPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id, token }, { error }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const supabase = await createClient();

  const { data: match } = await supabase.rpc('auction_owner_for_token', { p_token: token });
  const ownerRow = ((match ?? []) as { owner_id: string; league_id: string }[])[0];
  if (!ownerRow || ownerRow.league_id !== id) notFound();

  const auction = await loadAuction(supabase, id);
  if (!auction) notFound();
  const { league, owners, players, bids } = auction;
  const view = buildAuctionView(league, owners, players, bids);
  const me = view.owners.find((o) => o.id === ownerRow.owner_id)!;
  const money = (n: number) => formatMoney(n, league.currency);
  const leading = view.currentBidderId === me.id;
  const next = view.nextBid;
  const canBid = league.owner_bidding && view.onBlock && next !== null && !leading && next <= me.maxBid;
  const bid = placeOwnerBid.bind(null, id, token);

  return (
    <div className="min-h-screen bg-background">
      {league.status === 'live' && <AutoRefresh seconds={2} />}
      <header className="bg-surface border-b border-line px-4 py-4 text-center">
        <div className="text-xs font-bold uppercase tracking-[0.14em] text-accent">{league.name}</div>
        <div className="font-heading font-bold text-2xl text-ink">{me.teamName}</div>
        <div className="text-sm text-ink-muted">
          {money(me.remaining)} left · {me.squad.length}/{view.rules.minSquad}–{view.rules.maxSquad} players
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-6 space-y-5">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        {!league.owner_bidding && league.status === 'live' && (
          <AlertBanner tone="info">Phone bidding is off right now. Tell the auctioneer your bid.</AlertBanner>
        )}

        <div className={cardClass}>
          {view.onBlock ? (
            <>
              <OnTheBlock view={view} currency={league.currency} callStage={league.call_stage} compact />
              {view.bids.length > 0 && (
                <div className="mt-4 pt-3 border-t border-line">
                  <BidHistory view={view} currency={league.currency} limit={3} />
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-muted">
              {league.status === 'live' ? 'Waiting for the next player…' : league.status === 'complete' ? 'The auction is finished.' : 'The auction hasn’t started yet.'}
            </p>
          )}
        </div>

        {view.onBlock && league.owner_bidding && (
          <div className="space-y-3">
            {leading ? (
              <div className="rounded-2xl border-2 border-accent bg-accent/10 px-5 py-5 text-center font-heading font-bold text-2xl text-accent">
                You’re winning
              </div>
            ) : (
              <form action={bid}>
                <input type="hidden" name="playerId" value={view.onBlock.id} />
                <input type="hidden" name="amount" value={next ?? ''} />
                <SaveButton className={`${accentButtonClass} w-full !py-6 !text-2xl`} pendingLabel="Bidding…">
                  {canBid ? `Bid ${money(next!)}` : me.maxBid === 0 ? 'You can’t bid' : `Over your limit (${money(me.maxBid)})`}
                </SaveButton>
              </form>
            )}
            {!leading && me.maxBid > 0 && (
              <form action={bid} className="flex gap-2">
                <input type="hidden" name="playerId" value={view.onBlock.id} />
                <input
                  name="amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  required
                  placeholder="Jump to…"
                  aria-label="Bid amount"
                  className={`${inputClass} flex-1`}
                />
                <SaveButton className={outlineButtonClass} pendingLabel="…">Bid</SaveButton>
              </form>
            )}
            <p className="text-xs text-ink-muted text-center">
              Your limit on this player: {money(me.maxBid)}. It keeps enough back to fill your squad.
            </p>
          </div>
        )}

        <div className={cardClass}>
          <div className="text-xs font-bold uppercase tracking-wide text-ink-muted mb-2">Your squad</div>
          {me.squad.length === 0 ? (
            <p className="text-sm text-ink-muted">No players yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {me.squad.map((p) => (
                <li key={p.id} className="flex justify-between text-sm">
                  <span className="text-ink">{p.name}</span>
                  <span className="font-bold tabular-nums">{money(p.sold_price ?? 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
