import Image from 'next/image';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { cardClass } from '@/app/components/ui';
import { loadAuction } from '@/lib/auction/load';
import { AUCTION_STATUS_LABEL, buildAuctionView, formatMoney } from '@/lib/auction/view';
import { OnTheBlock, PursesTable, SquadsGrid } from '@/app/auctions/AuctionBoard';
import AutoRefresh from './AutoRefresh';

// Public, read-only live view of an auction league for owners and players to follow
// on their own phones. No sign-in needed; the organiser runs the auction from
// /auctions/[id]/room.
export default async function PublicAuctionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const auction = await loadAuction(supabase, id);
  if (!auction) notFound();
  const { league, owners, players } = auction;
  const view = buildAuctionView(league, owners, players);
  const isLive = league.status === 'live';

  return (
    <div className="min-h-screen bg-background">
      {isLive && <AutoRefresh seconds={4} />}
      <header className="relative overflow-hidden bg-surface border-b border-line text-ink">
        <div
          aria-hidden
          className="absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-25 blur-2xl"
          style={{ background: 'radial-gradient(circle at 35% 35%, #d4ff3a, transparent 70%)' }}
        />
        <div className="relative max-w-2xl mx-auto px-4 py-6 text-center">
          <Image src="/logo.png" alt="PicklerAlly DXB" width={40} height={40} className="mx-auto mb-2 rounded-full object-cover" />
          <h1 className="text-2xl font-bold tracking-tight">{league.name}</h1>
          <p className="text-ink-muted text-sm mt-1 font-medium">
            {isLive && <span className="inline-block h-2 w-2 rounded-full bg-accent mr-1.5 align-middle animate-pulse" aria-hidden />}
            {AUCTION_STATUS_LABEL[league.status]} · Kitty {formatMoney(league.kitty, league.currency)} per team
          </p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {league.status === 'setup' && (
          <div className={cardClass}>
            <p className="text-sm text-ink">The auction hasn’t started yet. {players.length} players are in the pool.</p>
          </div>
        )}

        {isLive && (
          <div className={cardClass}>
            {view.onBlock ? (
              <OnTheBlock view={view} currency={league.currency} compact />
            ) : (
              <p className="text-sm text-ink-muted">Waiting for the next player…</p>
            )}
          </div>
        )}

        {view.recentSales.length > 0 && isLive && (
          <p className="text-sm text-ink-muted">
            Last sale: <span className="font-bold text-ink">{view.recentSales[0].name}</span> to{' '}
            {view.owners.find((o) => o.id === view.recentSales[0].owner_id)?.teamName} for{' '}
            {formatMoney(view.recentSales[0].sold_price ?? 0, league.currency)}
          </p>
        )}

        <section>
          <h2 className="font-heading font-bold text-lg text-ink uppercase tracking-wide mb-3">Purses</h2>
          <PursesTable view={view} currency={league.currency} showMaxBid={false} />
        </section>

        <section>
          <h2 className="font-heading font-bold text-lg text-ink uppercase tracking-wide mb-3">Squads</h2>
          <SquadsGrid view={view} currency={league.currency} />
        </section>
      </main>
    </div>
  );
}
