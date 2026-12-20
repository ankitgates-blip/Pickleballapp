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
} from '@/app/components/ui';
import { loadAuction } from '@/lib/auction/load';
import { AUCTION_STATUS_LABEL, formatMoney, rulesOf, setupWarnings } from '@/lib/auction/view';
import { TIERS, TIER_LABEL, defaultTierPrices, tierRank } from '@/lib/auction/tiers';
import AuctionRulesFields from '../AuctionRulesFields';
import {
  addAuctionOwner,
  addAuctionPlayers,
  deleteAuctionLeague,
  removeAuctionOwner,
  removeAuctionPlayer,
  saveBasePrices,
  applyPriceBands,
  retainPlayer,
  releaseRetainedPlayer,
  startAuction,
  updateAuctionRules,
} from '../actions';

const sectionTitle = 'font-heading font-bold text-lg text-ink uppercase tracking-wide';

export default async function AuctionSetupPage({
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
  const isSetup = league.status === 'setup';

  const { data: people } = await supabase
    .from('people')
    .select('id, name, photo_url')
    .eq('organizer_id', organizer.id)
    .order('name', { ascending: true });

  const inPool = new Set(players.map((p) => p.person_id));
  const addable = (people ?? []).filter((p) => !inPool.has(p.id));
  const pool = [...players].sort(
    (a, b) => tierRank(a.tier) - tierRank(b.tier) || b.base_price - a.base_price || a.name.localeCompare(b.name)
  );
  const retained = players.filter((p) => p.retained);
  const retainable = pool.filter((p) => p.status === 'available');
  const editablePool = pool.filter((p) => p.status !== 'sold' && p.id !== league.current_player_id);

  const rules = rulesOf(league);
  const warnings = setupWarnings({
    ownerCount: owners.length,
    playerCount: players.length,
    rules,
    cheapestBasePrice: players.length ? Math.min(...players.map((p) => p.base_price)) : null,
  });
  const money = (n: number) => formatMoney(n, league.currency);
  // Band prices start at the suggested amounts for this kitty and squad size; the
  // organiser edits them before applying.
  const bandDefaults = defaultTierPrices(rules);

  return (
    <OrganizerShell organizerName={organizer.name} role={role}>
      <Link href="/auctions" className={`${linkClass} text-sm`}>← Auction leagues</Link>
      <div className="flex items-center justify-between gap-3 mt-2 mb-6">
        <h1 className={`text-2xl ${headingClass} truncate`}>{league.name}</h1>
        <span className={`${pillClass} ${league.status === 'live' ? 'bg-accent text-on-accent' : 'bg-navy-tint text-ink-muted'}`}>
          {AUCTION_STATUS_LABEL[league.status]}
        </span>
      </div>

      {error && <AlertBanner tone="error" className="mb-4">{error}</AlertBanner>}

      {!isSetup && (
        <div className={`${actionCardClass} mb-6 flex items-center justify-between gap-3`}>
          <span className="text-sm text-ink">
            {league.status === 'live' ? 'The auction is running.' : 'The auction is finished.'} Rules and owners are locked.
          </span>
          <Link href={`/auctions/${id}/room`} className={accentButtonClass}>Open auction room</Link>
        </div>
      )}

      {/* Rules */}
      <form action={updateAuctionRules.bind(null, id)} className={`${cardClass} mb-6`}>
        <h2 className={`${sectionTitle} mb-4`}>Rules</h2>
        <AuctionRulesFields
          disabled={!isSetup}
          defaults={{
            name: league.name,
            kitty: league.kitty,
            currency: league.currency,
            minSquad: league.min_squad,
            maxSquad: league.max_squad,
            bidIncrement: league.bid_increment,
          }}
        />
        {isSetup && (
          <div className="mt-4">
            <SaveButton className={outlineButtonClass} pendingLabel="Saving…">Save rules</SaveButton>
          </div>
        )}
      </form>

      {/* Owners */}
      <section className={`${cardClass} mb-6`}>
        <h2 className={`${sectionTitle} mb-1`}>Owners</h2>
        <p className="text-sm text-ink-muted mb-4">Each owner starts with {money(league.kitty)}.</p>
        {owners.length > 0 && (
          <ul className="space-y-2 mb-4">
            {owners.map((o) => (
              <li key={o.id} className="flex items-center justify-between rounded-xl bg-surface-2 border border-line px-3 py-2.5">
                <span className="text-sm text-ink">
                  <span className="font-bold">{o.team_name}</span>
                  <span className="text-ink-muted"> · {o.name}</span>
                </span>
                {isSetup && (
                  <form action={removeAuctionOwner.bind(null, id, o.id)}>
                    <SaveButton className="text-sm text-loss font-semibold" pendingLabel="Removing…">Remove</SaveButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        {isSetup && (
          <form action={addAuctionOwner.bind(null, id)} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input name="ownerName" required placeholder="Owner name" className={inputClass} />
            <input name="teamName" required placeholder="Team name, e.g. Dink Kings" className={inputClass} />
            <SaveButton className={outlineButtonClass} pendingLabel="Adding…">Add owner</SaveButton>
          </form>
        )}
      </section>

      {/* Player pool */}
      <section className={`${cardClass} mb-6`}>
        <h2 className={`${sectionTitle} mb-1`}>Player pool</h2>
        <p className="text-sm text-ink-muted mb-4">
          {players.length} player{players.length === 1 ? '' : 's'}. The base price is the opening bid for that player.
        </p>

        {league.status !== 'complete' && (
          <form action={addAuctionPlayers.bind(null, id)} className="rounded-xl bg-surface-2 border border-line p-4 mb-5">
            <h3 className="text-sm font-bold text-ink mb-3">Add players</h3>
            {addable.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3 max-h-72 overflow-y-auto">
                {addable.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm text-ink cursor-pointer has-[:checked]:border-accent">
                    <input type="checkbox" name="personIds" value={p.id} className="accent-[var(--nc-accent)]" />
                    <PersonAvatar photoUrl={p.photo_url} name={p.name} size={24} />
                    <span className="truncate">{p.name}</span>
                  </label>
                ))}
              </div>
            )}
            <textarea
              name="newNames"
              rows={2}
              placeholder={addable.length > 0 ? 'Or type new names, one per line' : 'Type player names, one per line'}
              className={`${inputClass} mb-3`}
            />
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex-1 min-w-36">
                <span className="block text-xs font-bold uppercase tracking-wide text-ink-muted mb-1.5">Base price for these</span>
                <input name="basePrice" type="number" inputMode="numeric" min={1} step={1} required defaultValue={Math.max(1, Math.round(league.kitty / 20))} className={inputClass} />
              </label>
              <SaveButton className={outlineButtonClass} pendingLabel="Adding…">Add to pool</SaveButton>
            </div>
          </form>
        )}

        {editablePool.length > 0 && (
          <form action={applyPriceBands.bind(null, id)} className="rounded-xl bg-surface-2 border border-line p-4 mb-5">
            <h3 className="text-sm font-bold text-ink mb-1">Price bands</h3>
            <p className="text-xs text-ink-muted mb-3">
              Bands are auctioned in order, Marquee first. “Suggest from stats” sorts players by their win rate
              (players with fewer than 3 games go in Bronze).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
              {TIERS.map((tier) => (
                <label key={tier}>
                  <span className="block text-xs font-bold uppercase tracking-wide text-ink-muted mb-1">{TIER_LABEL[tier]}</span>
                  <input
                    name={`band:${tier}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    required
                    defaultValue={bandDefaults[tier]}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" name="mode" value="suggest" className={accentButtonClass}>Suggest bands from stats</button>
              <button type="submit" name="mode" value="prices" className={outlineButtonClass}>Apply band prices only</button>
            </div>
          </form>
        )}

        {editablePool.length > 0 && (
          <form action={saveBasePrices.bind(null, id)}>
            <ul className="divide-y divide-line">
              {editablePool.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <PersonAvatar photoUrl={p.photo_url} name={p.name} size={32} />
                  <span className="flex-1 min-w-0 text-sm text-ink truncate">
                    {p.name}
                    {p.status === 'unsold' && <span className="ml-2 text-xs text-warn font-semibold">unsold</span>}
                  </span>
                  <select
                    name={`tier:${p.id}`}
                    defaultValue={p.tier ?? ''}
                    aria-label={`Band for ${p.name}`}
                    className={`${inputClass} !w-28`}
                  >
                    <option value="">No band</option>
                    {TIERS.map((tier) => (
                      <option key={tier} value={tier}>{TIER_LABEL[tier]}</option>
                    ))}
                  </select>
                  <input
                    name={`price:${p.id}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    required
                    defaultValue={p.base_price}
                    aria-label={`Base price for ${p.name}`}
                    className={`${inputClass} !w-28 text-right`}
                  />
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <SaveButton className={outlineButtonClass} pendingLabel="Saving…">Save bands and prices</SaveButton>
            </div>
          </form>
        )}

        {editablePool.length > 0 && (
          <details className="mt-4">
            <summary className="text-sm text-ink-muted cursor-pointer">Remove a player from the pool</summary>
            <ul className="mt-2 flex flex-wrap gap-2">
              {editablePool.map((p) => (
                <li key={p.id}>
                  <form action={removeAuctionPlayer.bind(null, id, p.id)}>
                    <SaveButton className="rounded-lg border border-line px-2.5 py-1 text-xs text-loss font-semibold" pendingLabel="…">
                      ✕ {p.name}
                    </SaveButton>
                  </form>
                </li>
              ))}
            </ul>
          </details>
        )}

        {pool.some((p) => p.status === 'sold') && (
          <p className="text-xs text-ink-muted mt-4">Sold players are managed from the auction room.</p>
        )}
      </section>

      {(isSetup || retained.length > 0) && owners.length > 0 && (
        <section className={`${cardClass} mb-6`}>
          <h2 className={`${sectionTitle} mb-1`}>Retained players</h2>
          <p className="text-sm text-ink-muted mb-4">
            Before bidding starts, an owner can keep a player at a fixed price. It comes out of their kitty like a
            normal buy.
          </p>
          {retained.length > 0 && (
            <ul className="space-y-2 mb-4">
              {retained.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl bg-surface-2 border border-line px-3 py-2">
                  <PersonAvatar photoUrl={p.photo_url} name={p.name} size={28} />
                  <span className="flex-1 min-w-0 text-sm text-ink truncate">
                    <span className="font-bold">{p.name}</span>
                    <span className="text-ink-muted"> · {owners.find((o) => o.id === p.owner_id)?.team_name}</span>
                  </span>
                  <span className="text-sm font-bold tabular-nums text-ink">{money(p.sold_price ?? 0)}</span>
                  {isSetup && (
                    <form action={releaseRetainedPlayer.bind(null, id, p.id)}>
                      <SaveButton className="text-xs text-loss font-semibold" pendingLabel="…">Release</SaveButton>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isSetup && retainable.length > 0 && (
            <form action={retainPlayer.bind(null, id)} className="grid gap-2 sm:grid-cols-[1fr_1fr_7rem_auto]">
              <select name="ownerId" required defaultValue="" aria-label="Owner" className={inputClass}>
                <option value="" disabled>Owner…</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>{o.team_name}</option>
                ))}
              </select>
              <select name="playerId" required defaultValue="" aria-label="Player to retain" className={inputClass}>
                <option value="" disabled>Player…</option>
                {retainable.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {money(p.base_price)}</option>
                ))}
              </select>
              <input name="price" type="number" inputMode="numeric" min={1} step={1} required placeholder="Price" aria-label="Retention price" className={inputClass} />
              <SaveButton className={outlineButtonClass} pendingLabel="…">Retain</SaveButton>
            </form>
          )}
        </section>
      )}

      {isSetup && (
        <section className={`${actionCardClass} mb-6`}>
          <h2 className={`${sectionTitle} mb-2`}>Ready?</h2>
          {warnings.map((w) => (
            <AlertBanner key={w} tone="warning" className="mb-2">{w}</AlertBanner>
          ))}
          <p className="text-sm text-ink-muted mb-4">
            Starting locks the rules and owners. You can still add players to the pool during the auction.
          </p>
          <form action={startAuction.bind(null, id)}>
            <SaveButton className={accentButtonClass} pendingLabel="Starting…">Start the auction</SaveButton>
          </form>
        </section>
      )}

      {role === 'owner' && (
        <details className="mt-8">
          <summary className="text-sm text-ink-muted cursor-pointer">Delete this auction league</summary>
          <form action={deleteAuctionLeague.bind(null, id)} className="mt-3">
            <SaveButton className="text-sm text-loss font-semibold" pendingLabel="Deleting…">
              Yes, delete {league.name} and all its squads
            </SaveButton>
          </form>
        </details>
      )}
    </OrganizerShell>
  );
}
