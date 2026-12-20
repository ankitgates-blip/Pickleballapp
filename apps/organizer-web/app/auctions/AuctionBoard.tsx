// Read-only pieces shared by the auction room (organiser) and the public auction
// page (owners' phones): the player on the block, every owner's purse, and squads.
import PersonAvatar from '@/app/components/PersonAvatar';
import { cardClass } from '@/app/components/ui';
import { formatMoney, type AuctionPlayerRow, type AuctionView } from '@/lib/auction/view';
import { TIER_LABEL } from '@/lib/auction/tiers';

export const CALL_LABEL = ['', 'Going once…', 'Going twice…'] as const;

export function TierPill({ tier }: { tier: AuctionPlayerRow['tier'] }) {
  if (!tier) return null;
  const tone =
    tier === 'marquee'
      ? 'bg-accent text-on-accent'
      : tier === 'gold'
        ? 'bg-gold-bright/20 text-gold-bright'
        : tier === 'silver'
          ? 'bg-silver/20 text-silver'
          : 'bg-bronze/25 text-bronze';
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${tone}`}>{TIER_LABEL[tier]}</span>;
}

export function BidHistory({ view, currency, limit = 6 }: { view: AuctionView; currency: string; limit?: number }) {
  if (view.bids.length === 0) return null;
  return (
    <ol className="space-y-1 text-sm">
      {view.bids.slice(0, limit).map((b, i) => (
        <li key={b.id} className={`flex justify-between gap-3 ${i === 0 ? 'text-ink font-bold' : 'text-ink-muted'}`}>
          <span className="truncate">{b.teamName}</span>
          <span className="tabular-nums">{formatMoney(b.amount, currency)}</span>
        </li>
      ))}
    </ol>
  );
}

export function OnTheBlock({
  view,
  currency,
  callStage = 0,
  compact = false,
}: {
  view: AuctionView;
  currency: string;
  callStage?: number;
  compact?: boolean;
}) {
  const player = view.onBlock;
  if (!player) return null;
  const leader = view.owners.find((o) => o.id === view.currentBidderId);
  const call = leader ? CALL_LABEL[callStage] ?? '' : '';
  return (
    <div className="flex items-center gap-4">
      <PersonAvatar photoUrl={player.photo_url} name={player.name} size={compact ? 56 : 72} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-accent">On the block</span>
          <TierPill tier={player.tier} />
        </div>
        <div className="font-heading font-bold text-2xl text-ink truncate">{player.name}</div>
        <div className="text-sm text-ink-muted">Base price {formatMoney(player.base_price, currency)}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-xs font-bold uppercase tracking-wide text-ink-muted">{leader ? 'Highest bid' : 'No bids yet'}</div>
        <div className="font-heading font-extrabold text-3xl text-accent tabular-nums">
          {view.currentBid !== null ? formatMoney(view.currentBid, currency) : '–'}
        </div>
        {leader && <div className="text-sm font-bold text-ink truncate max-w-40">{leader.teamName}</div>}
        {call && <div className="text-sm font-extrabold uppercase text-warn animate-pulse">{call}</div>}
      </div>
    </div>
  );
}

export function PursesTable({ view, currency, showMaxBid }: { view: AuctionView; currency: string; showMaxBid: boolean }) {
  const { rules } = view;
  return (
    <div className={`${cardClass} !p-0 overflow-x-auto`}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-ink-muted border-b border-line">
            <th className="px-4 py-3 font-bold">Team</th>
            <th className="px-2 py-3 font-bold text-center">Squad</th>
            <th className="px-2 py-3 font-bold text-right">Spent</th>
            <th className="px-4 py-3 font-bold text-right">Left</th>
            {showMaxBid && <th className="px-4 py-3 font-bold text-right">Max bid</th>}
          </tr>
        </thead>
        <tbody>
          {view.owners.map((o) => (
            <tr key={o.id} className={`border-b border-line last:border-0 ${o.id === view.currentBidderId ? 'bg-accent/10' : ''}`}>
              <td className="px-4 py-3">
                <div className="font-bold text-ink">{o.teamName}</div>
                <div className="text-xs text-ink-muted">{o.name}</div>
              </td>
              <td className={`px-2 py-3 text-center tabular-nums ${o.squadComplete ? 'text-accent font-bold' : 'text-ink'}`}>
                {o.squad.length}/{rules.minSquad}
                {rules.maxSquad !== rules.minSquad && <span className="text-ink-muted">–{rules.maxSquad}</span>}
              </td>
              <td className="px-2 py-3 text-right tabular-nums text-ink-muted">{formatMoney(o.spent, currency)}</td>
              <td className="px-4 py-3 text-right tabular-nums font-bold text-ink">{formatMoney(o.remaining, currency)}</td>
              {showMaxBid && (
                <td className={`px-4 py-3 text-right tabular-nums ${o.maxBid === 0 ? 'text-loss' : 'text-ink'}`}>
                  {o.maxBid === 0 ? 'Out' : formatMoney(o.maxBid, currency)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SquadsGrid({
  view,
  currency,
  renderAction,
}: {
  view: AuctionView;
  currency: string;
  renderAction?: (player: AuctionPlayerRow) => React.ReactNode;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {view.owners.map((o) => (
        <div key={o.id} className={cardClass}>
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <div className="min-w-0">
              <div className="font-heading font-bold text-lg text-ink truncate">{o.teamName}</div>
              <div className="text-xs text-ink-muted">Owner {o.name}</div>
            </div>
            <div className="text-xs text-ink-muted shrink-0">{formatMoney(o.remaining, currency)} left</div>
          </div>
          {o.squad.length === 0 ? (
            <p className="text-sm text-ink-muted">No players yet.</p>
          ) : (
            <ul className="space-y-2">
              {o.squad.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5">
                  <PersonAvatar photoUrl={p.photo_url} name={p.name} size={28} />
                  <span className="flex-1 min-w-0 text-sm text-ink truncate">
                    {p.name}
                    {p.retained && <span className="ml-1.5 text-[11px] font-bold uppercase text-accent">Retained</span>}
                  </span>
                  <span className="text-sm font-bold tabular-nums text-ink">{formatMoney(p.sold_price ?? 0, currency)}</span>
                  {renderAction?.(p)}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
