import Link from 'next/link';
import { requireOrganizer } from '@/lib/supabase/requireOrganizer';
import OrganizerShell from '@/app/components/OrganizerShell';
import PageHero from '@/app/components/PageHero';
import { GavelArt } from '@/app/components/art/HeroArt';
import AlertBanner from '@/app/components/AlertBanner';
import SaveButton from '@/app/components/SaveButton';
import { accentButtonClass, cardClass, pillClass } from '@/app/components/ui';
import { AUCTION_STATUS_LABEL as STATUS_LABEL, formatMoney } from '@/lib/auction/view';
import AuctionRulesFields from './AuctionRulesFields';
import { createAuctionLeague } from './actions';

export default async function AuctionLeaguesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, organizer, role } = await requireOrganizer();

  const { data: leagues } = await supabase
    .from('auction_leagues')
    .select('id, name, kitty, currency, status, created_at, auction_owners(count), auction_players(count)')
    .eq('organizer_id', organizer.id)
    .order('created_at', { ascending: false });

  return (
    <OrganizerShell organizerName={organizer.name} role={role}>
      <PageHero
        kicker="Live bidding"
        title="Auction leagues"
        subtitle="IPL style: you name the team owners, every owner gets the same kitty, each player has a base price, and owners bid to build their squads."
        art={<GavelArt className="h-full w-full" />}
      />

      {error && <AlertBanner tone="error" className="mb-4">{error}</AlertBanner>}

      {(leagues ?? []).length > 0 && (
        <ul className="grid gap-3 mb-8">
          {(leagues ?? []).map((l) => {
            const owners = (l.auction_owners as unknown as { count: number }[])?.[0]?.count ?? 0;
            const players = (l.auction_players as unknown as { count: number }[])?.[0]?.count ?? 0;
            const href = l.status === 'setup' ? `/auctions/${l.id}` : `/auctions/${l.id}/room`;
            return (
              <li key={l.id}>
                <Link href={href} className={`${cardClass} block hover:border-accent/70 transition-colors`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-heading font-bold text-lg text-ink truncate">{l.name}</span>
                    <span
                      className={`${pillClass} ${l.status === 'live' ? 'bg-accent text-on-accent' : 'bg-navy-tint text-ink-muted'}`}
                    >
                      {STATUS_LABEL[l.status as keyof typeof STATUS_LABEL]}
                    </span>
                  </div>
                  <div className="text-sm text-ink-muted mt-1">
                    {owners} owners · {players} players · kitty {formatMoney(l.kitty, l.currency)}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <form action={createAuctionLeague} className={cardClass}>
        <h2 className="font-heading font-bold text-lg text-ink mb-4 uppercase tracking-wide">New auction league</h2>
        <AuctionRulesFields />
        <div className="mt-5">
          <SaveButton className={accentButtonClass} pendingLabel="Creating…">
            Create and add owners
          </SaveButton>
        </div>
      </form>
    </OrganizerShell>
  );
}
