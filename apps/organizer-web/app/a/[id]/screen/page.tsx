import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PersonAvatar from '@/app/components/PersonAvatar';
import { loadAuction } from '@/lib/auction/load';
import { buildAuctionView, formatMoney } from '@/lib/auction/view';
import { TIER_LABEL } from '@/lib/auction/tiers';
import { CALL_LABEL, TierPill } from '@/app/auctions/AuctionBoard';
import AutoRefresh from '../AutoRefresh';

// Big-screen mode: for a TV or projector at the venue. Large type, no controls,
// refreshes every 2 seconds, and shows a SOLD moment for a few seconds after each sale.
const SOLD_MOMENT_MS = 10_000;

export default async function AuctionBigScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const auction = await loadAuction(supabase, id);
  if (!auction) notFound();
  const { league, owners, players, bids } = auction;
  const view = buildAuctionView(league, owners, players, bids);
  const money = (n: number) => formatMoney(n, league.currency);
  const leader = view.owners.find((o) => o.id === view.currentBidderId);

  const lastSold = players.find((p) => p.id === league.last_sold_player_id && p.status === 'sold');
  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request
  const now = Date.now();
  const showSold =
    lastSold && league.last_sold_at && now - new Date(league.last_sold_at).getTime() < SOLD_MOMENT_MS && !view.onBlock;
  const soldTo = lastSold ? view.owners.find((o) => o.id === lastSold.owner_id) : undefined;
  const call = leader ? CALL_LABEL[league.call_stage] ?? '' : '';

  return (
    <div className="min-h-screen bg-background text-ink flex flex-col">
      {league.status === 'live' && <AutoRefresh seconds={2} />}
      <header className="flex items-center justify-between px-8 py-5 border-b border-line">
        <div className="font-heading font-extrabold text-3xl uppercase tracking-wide">{league.name}</div>
        <div className="flex items-center gap-3 text-lg font-bold text-ink-muted">
          {view.currentSet && (
            <span>
              Set: <span className="text-ink">{view.currentSet.tier ? TIER_LABEL[view.currentSet.tier] : 'Open'}</span>
            </span>
          )}
          {league.status === 'live' && (
            <span className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-1 text-on-accent">
              <span className="h-2.5 w-2.5 rounded-full bg-on-accent animate-pulse" aria-hidden /> LIVE
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-8 py-10 relative">
        {showSold && lastSold ? (
          <div className="text-center">
            <div className="font-heading font-extrabold text-[9rem] leading-none text-accent tracking-wide drop-shadow-[0_0_40px_rgba(212,255,58,0.45)] animate-pulse">
              SOLD!
            </div>
            <div className="mt-6 font-heading font-bold text-6xl">{lastSold.name}</div>
            <div className="mt-4 text-4xl text-ink-muted">
              to <span className="text-ink font-bold">{soldTo?.teamName}</span> for{' '}
              <span className="text-accent font-extrabold">{money(lastSold.sold_price ?? 0)}</span>
            </div>
          </div>
        ) : view.onBlock ? (
          <div className="w-full max-w-6xl grid grid-cols-[auto_1fr_auto] items-center gap-12">
            <PersonAvatar photoUrl={view.onBlock.photo_url} name={view.onBlock.name} size={220} />
            <div className="min-w-0">
              <TierPill tier={view.onBlock.tier} />
              <div className="font-heading font-extrabold text-7xl leading-tight truncate mt-3">{view.onBlock.name}</div>
              <div className="text-3xl text-ink-muted mt-2">Base price {money(view.onBlock.base_price)}</div>
              {view.bids.length > 0 && (
                <ol className="mt-6 space-y-1 text-2xl">
                  {view.bids.slice(1, 4).map((b) => (
                    <li key={b.id} className="text-ink-muted">
                      {b.teamName} · {money(b.amount)}
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold uppercase tracking-wide text-ink-muted">{leader ? 'Highest bid' : 'No bids yet'}</div>
              <div className="font-heading font-extrabold text-8xl text-accent tabular-nums">
                {view.currentBid !== null ? money(view.currentBid) : '–'}
              </div>
              {leader && <div className="text-4xl font-bold mt-2">{leader.teamName}</div>}
              {call && <div className="text-5xl font-extrabold uppercase text-warn mt-6 animate-pulse">{call}</div>}
            </div>
          </div>
        ) : (
          <div className="text-center text-4xl text-ink-muted">
            {league.status === 'live'
              ? 'Next player coming up…'
              : league.status === 'complete'
                ? 'The auction is complete.'
                : 'The auction starts soon.'}
          </div>
        )}
      </main>

      <footer className="grid gap-3 px-8 py-6 border-t border-line" style={{ gridTemplateColumns: `repeat(${Math.max(1, view.owners.length)}, minmax(0, 1fr))` }}>
        {view.owners.map((o) => (
          <div
            key={o.id}
            className={`rounded-2xl border px-5 py-4 ${o.id === view.currentBidderId ? 'border-accent bg-accent/10' : 'border-line bg-surface'}`}
          >
            <div className="font-heading font-bold text-2xl truncate">{o.teamName}</div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-3xl font-extrabold tabular-nums">{money(o.remaining)}</span>
              <span className="text-xl text-ink-muted tabular-nums">
                {o.squad.length}/{view.rules.maxSquad}
              </span>
            </div>
          </div>
        ))}
      </footer>
    </div>
  );
}
