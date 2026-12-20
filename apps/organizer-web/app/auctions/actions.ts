'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireOrganizer, requireOwner } from '@/lib/supabase/requireOrganizer';
import { buildWinPercentageByPersonId } from '@/lib/stats/buildWinPercentageByPersonId';
import { reservePrice } from '@/lib/auction/budget';
import { TIERS, isTier, retentionError, suggestTiers, type Tier } from '@/lib/auction/tiers';
import { generateTieFixtures } from '@/lib/auction/standings';

const setupPath = (id: string) => `/auctions/${id}`;
const roomPath = (id: string) => `/auctions/${id}/room`;
const matchesPath = (id: string) => `/auctions/${id}/matches`;

// Errors a person can fix (a bid over the limit, a missing owner) come back to the
// same page as a banner instead of the generic error screen. redirect() throws, so
// callers must `return fail(...)` outside any try/catch.
function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

// After a successful change, revalidate every page that shows this auction and land
// back on a clean URL, so an error banner from an earlier attempt doesn't linger.
function done(id: string, path: string): never {
  revalidatePath(setupPath(id));
  revalidatePath(roomPath(id));
  revalidatePath(matchesPath(id));
  revalidatePath(`/a/${id}`, 'layout');
  revalidatePath('/auctions');
  redirect(path);
}

function wholeNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : null;
}

type Rules = { name: string; kitty: number; currency: string; minSquad: number; maxSquad: number; bidIncrement: number };

function readRules(formData: FormData): Rules | string {
  const name = String(formData.get('name') ?? '').trim();
  const currency = String(formData.get('currency') ?? '').trim() || 'pts';
  const kitty = wholeNumber(formData.get('kitty'));
  const minSquad = wholeNumber(formData.get('minSquad'));
  const maxSquad = wholeNumber(formData.get('maxSquad'));
  const bidIncrement = wholeNumber(formData.get('bidIncrement'));

  if (!name) return 'Give the league a name.';
  if (currency.length > 8) return 'Keep the money label to 8 characters or fewer, e.g. pts or AED.';
  if (kitty === null || kitty <= 0) return 'The kitty must be a whole number above 0.';
  if (minSquad === null || minSquad < 1) return 'Minimum squad size must be at least 1.';
  if (maxSquad === null || maxSquad < minSquad) return 'Maximum squad size can’t be below the minimum.';
  if (bidIncrement === null || bidIncrement <= 0) return 'The bid step must be a whole number above 0.';
  return { name, kitty, currency, minSquad, maxSquad, bidIncrement };
}

async function leagueStatus(
  supabase: Awaited<ReturnType<typeof requireOrganizer>>['supabase'],
  id: string
): Promise<string | null> {
  const { data } = await supabase.from('auction_leagues').select('status').eq('id', id).maybeSingle();
  return data?.status ?? null;
}

// ---------------------------------------------------------------- setup

export async function createAuctionLeague(formData: FormData) {
  const { supabase, organizer } = await requireOrganizer();
  const rules = readRules(formData);
  if (typeof rules === 'string') return fail('/auctions', rules);

  const { data, error } = await supabase
    .from('auction_leagues')
    .insert({
      organizer_id: organizer.id,
      name: rules.name,
      kitty: rules.kitty,
      currency: rules.currency,
      min_squad: rules.minSquad,
      max_squad: rules.maxSquad,
      bid_increment: rules.bidIncrement,
    })
    .select('id')
    .single();

  if (error || !data) return fail('/auctions', error?.message ?? 'Could not create the auction league.');
  revalidatePath('/auctions');
  redirect(setupPath(data.id));
}

export async function updateAuctionRules(id: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const rules = readRules(formData);
  if (typeof rules === 'string') return fail(setupPath(id), rules);
  if ((await leagueStatus(supabase, id)) !== 'setup') {
    return fail(setupPath(id), 'Rules are locked once the auction has started.');
  }

  const { error } = await supabase
    .from('auction_leagues')
    .update({
      name: rules.name,
      kitty: rules.kitty,
      currency: rules.currency,
      min_squad: rules.minSquad,
      max_squad: rules.maxSquad,
      bid_increment: rules.bidIncrement,
    })
    .eq('id', id);
  if (error) return fail(setupPath(id), error.message);
  done(id, setupPath(id));
}

export async function addAuctionOwner(id: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const name = String(formData.get('ownerName') ?? '').trim();
  const teamName = String(formData.get('teamName') ?? '').trim();
  if (!name || !teamName) return fail(setupPath(id), 'Enter both the owner’s name and their team name.');
  if ((await leagueStatus(supabase, id)) !== 'setup') {
    return fail(setupPath(id), 'Owners are locked once the auction has started.');
  }

  const { error } = await supabase.from('auction_owners').insert({ league_id: id, name, team_name: teamName });
  if (error) return fail(setupPath(id), error.message);
  done(id, setupPath(id));
}

export async function removeAuctionOwner(id: string, ownerId: string) {
  const { supabase } = await requireOrganizer();
  if ((await leagueStatus(supabase, id)) !== 'setup') {
    return fail(setupPath(id), 'Owners are locked once the auction has started.');
  }
  const { error } = await supabase.from('auction_owners').delete().eq('id', ownerId).eq('league_id', id);
  if (error) return fail(setupPath(id), error.message);
  done(id, setupPath(id));
}

/**
 * Adds players to the pool at one base price: ticked existing player profiles, plus
 * any new names typed in (one per line), which become new player profiles first.
 */
export async function addAuctionPlayers(id: string, formData: FormData) {
  const { supabase, organizer } = await requireOrganizer();
  const basePrice = wholeNumber(formData.get('basePrice'));
  if (basePrice === null || basePrice <= 0) return fail(setupPath(id), 'The base price must be a whole number above 0.');

  const status = await leagueStatus(supabase, id);
  if (status === null) return fail('/auctions', 'Auction not found.');
  if (status === 'complete') return fail(setupPath(id), 'This auction is finished.');

  const personIds = new Set(formData.getAll('personIds').map(String));

  const newNames = String(formData.get('newNames') ?? '')
    .split(/\r?\n|,/)
    .map((n) => n.trim())
    .filter(Boolean);

  if (newNames.length > 0) {
    // Reuse a profile when the name already exists (case-insensitive), so typing a
    // regular's name doesn't create a duplicate person.
    const { data: existing, error } = await supabase
      .from('people')
      .select('id, name')
      .eq('organizer_id', organizer.id);
    if (error) return fail(setupPath(id), error.message);

    const byName = new Map((existing ?? []).map((p) => [p.name.trim().toLowerCase(), p.id]));
    const toCreate: string[] = [];
    for (const name of newNames) {
      const match = byName.get(name.toLowerCase());
      if (match) personIds.add(match);
      else if (!toCreate.some((n) => n.toLowerCase() === name.toLowerCase())) toCreate.push(name);
    }

    if (toCreate.length > 0) {
      const { data: created, error: createError } = await supabase
        .from('people')
        .insert(toCreate.map((name) => ({ organizer_id: organizer.id, name })))
        .select('id');
      if (createError) return fail(setupPath(id), createError.message);
      for (const p of created ?? []) personIds.add(p.id);
    }
  }

  if (personIds.size === 0) return fail(setupPath(id), 'Tick some players or type new names to add.');

  // ignoreDuplicates: anyone already in the pool keeps their existing price.
  const { error } = await supabase
    .from('auction_players')
    .upsert(
      [...personIds].map((personId) => ({ league_id: id, person_id: personId, base_price: basePrice })),
      { onConflict: 'league_id,person_id', ignoreDuplicates: true }
    );
  if (error) return fail(setupPath(id), error.message);
  done(id, setupPath(id));
}

/**
 * Saves every edited base price and band on the setup page in one go (fields named
 * price:<playerId> and tier:<playerId>).
 */
export async function saveBasePrices(id: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const updates: { playerId: string; price: number; tier: Tier | null }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith('price:')) continue;
    const playerId = key.slice('price:'.length);
    const price = wholeNumber(value);
    if (price === null || price <= 0) return fail(setupPath(id), 'Every base price must be a whole number above 0.');
    const tierValue = formData.get(`tier:${playerId}`);
    updates.push({ playerId, price, tier: isTier(tierValue) ? tierValue : null });
  }

  const results = await Promise.all(
    updates.map(({ playerId, price, tier }) =>
      supabase
        .from('auction_players')
        .update({ base_price: price, tier })
        .eq('id', playerId)
        .eq('league_id', id)
        // A sold player's base price no longer matters, and changing the price of
        // the player on the block mid-bidding would be confusing; neither is shown
        // as editable, and this keeps a stale form from touching them.
        .neq('status', 'sold')
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(setupPath(id), failed.error.message);
  done(id, setupPath(id));
}

/**
 * Price bands. mode=suggest re-bands every unsold pool player from their overall win
 * percentage, then prices them; mode=prices only applies the band prices to the
 * bands players already have.
 */
export async function applyPriceBands(id: string, formData: FormData) {
  const { supabase, organizer } = await requireOrganizer();
  const prices = {} as Record<Tier, number>;
  for (const tier of TIERS) {
    const price = wholeNumber(formData.get(`band:${tier}`));
    if (price === null || price <= 0) return fail(setupPath(id), 'Every band price must be a whole number above 0.');
    prices[tier] = price;
  }
  const suggest = formData.get('mode') === 'suggest';

  const { data: pool, error } = await supabase
    .from('auction_players')
    .select('id, person_id, tier')
    .eq('league_id', id)
    .neq('status', 'sold');
  if (error) return fail(setupPath(id), error.message);
  const { data: league } = await supabase.from('auction_leagues').select('current_player_id').eq('id', id).maybeSingle();
  const editable = (pool ?? []).filter((p) => p.id !== league?.current_player_id);
  if (editable.length === 0) return fail(setupPath(id), 'Add players to the pool first.');

  let tierById = new Map<string, Tier | null>(editable.map((p) => [p.id, isTier(p.tier) ? p.tier : null]));
  if (suggest) {
    const winPct = await buildWinPercentageByPersonId(supabase, organizer.id, editable.map((p) => p.person_id));
    tierById = suggestTiers(editable.map((p) => ({ id: p.id, winPercentage: winPct.get(p.person_id) ?? null })));
  }

  const results = await Promise.all(
    editable
      .filter((p) => tierById.get(p.id))
      .map((p) => {
        const tier = tierById.get(p.id) as Tier;
        return supabase.from('auction_players').update({ tier, base_price: prices[tier] }).eq('id', p.id).neq('status', 'sold');
      })
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(setupPath(id), failed.error.message);
  done(id, setupPath(id));
}

/** Before the auction: an owner keeps a player at a fixed price, outside the bidding. */
export async function retainPlayer(id: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const ownerId = String(formData.get('ownerId') ?? '');
  const playerId = String(formData.get('playerId') ?? '');
  const price = wholeNumber(formData.get('price'));
  if (!ownerId || !playerId) return fail(setupPath(id), 'Pick an owner and a player to retain.');

  const { data: league } = await supabase
    .from('auction_leagues')
    .select('status, kitty, min_squad, max_squad, bid_increment')
    .eq('id', id)
    .maybeSingle();
  if (!league) return fail('/auctions', 'Auction not found.');
  if (league.status !== 'setup') return fail(setupPath(id), 'Players can only be retained before the auction starts.');

  const { data: pool } = await supabase.from('auction_players').select('id, status, owner_id, sold_price, base_price').eq('league_id', id);
  const squad = (pool ?? []).filter((p) => p.status === 'sold' && p.owner_id === ownerId);
  const reserve = reservePrice((pool ?? []).filter((p) => p.status !== 'sold' && p.id !== playerId).map((p) => p.base_price));
  const problem = retentionError(
    { kitty: league.kitty, minSquad: league.min_squad, maxSquad: league.max_squad, bidIncrement: league.bid_increment },
    { spent: squad.reduce((sum, p) => sum + (p.sold_price ?? 0), 0), squadSize: squad.length },
    price ?? 0,
    reserve
  );
  if (problem) return fail(setupPath(id), problem);

  const { data: updated, error } = await supabase
    .from('auction_players')
    .update({ status: 'sold', owner_id: ownerId, sold_price: price, sold_at: new Date().toISOString(), retained: true })
    .eq('id', playerId)
    .eq('league_id', id)
    .eq('status', 'available')
    .select('id');
  if (error) return fail(setupPath(id), error.message);
  if (!updated?.length) return fail(setupPath(id), 'That player is not available to retain.');
  done(id, setupPath(id));
}

export async function releaseRetainedPlayer(id: string, playerId: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase
    .from('auction_players')
    .update({ status: 'available', owner_id: null, sold_price: null, sold_at: null, retained: false })
    .eq('id', playerId)
    .eq('league_id', id)
    .eq('retained', true);
  if (error) return fail(setupPath(id), error.message);
  done(id, setupPath(id));
}

export async function removeAuctionPlayer(id: string, playerId: string) {
  const { supabase } = await requireOrganizer();
  const { data: league } = await supabase.from('auction_leagues').select('current_player_id').eq('id', id).maybeSingle();
  if (league?.current_player_id === playerId) {
    return fail(setupPath(id), 'That player is up for bidding right now. Pass them first.');
  }
  const { error } = await supabase
    .from('auction_players')
    .delete()
    .eq('id', playerId)
    .eq('league_id', id)
    .neq('status', 'sold');
  if (error) return fail(setupPath(id), error.message);
  done(id, setupPath(id));
}

export async function startAuction(id: string) {
  const { supabase } = await requireOrganizer();
  const [{ count: ownerCount }, { count: playerCount }] = await Promise.all([
    supabase.from('auction_owners').select('id', { count: 'exact', head: true }).eq('league_id', id),
    supabase.from('auction_players').select('id', { count: 'exact', head: true }).eq('league_id', id),
  ]);
  if ((ownerCount ?? 0) < 2) return fail(setupPath(id), 'Add at least 2 owners before starting.');
  if ((playerCount ?? 0) < 1) return fail(setupPath(id), 'Add players to the pool before starting.');

  const { error } = await supabase.from('auction_leagues').update({ status: 'live' }).eq('id', id).eq('status', 'setup');
  if (error) return fail(setupPath(id), error.message);
  done(id, roomPath(id));
}

export async function deleteAuctionLeague(id: string) {
  const { supabase } = await requireOwner();
  const { error } = await supabase.from('auction_leagues').delete().eq('id', id);
  if (error) return fail(setupPath(id), error.message);
  revalidatePath('/auctions');
  redirect('/auctions');
}

// ---------------------------------------------------------------- auction room

export async function putPlayerUp(id: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const playerId = String(formData.get('playerId') ?? '') || null;
  const { error } = await supabase.rpc('put_auction_player_up', { p_league_id: id, p_player_id: playerId });
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** One-tap bid (the next step) or, when an amount is typed, a jump bid. */
export async function placeBid(id: string, ownerId: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const raw = formData.get('amount');
  let amount: number | null = null;
  if (typeof raw === 'string' && raw.trim() !== '') {
    amount = wholeNumber(raw);
    if (amount === null || amount <= 0) return fail(roomPath(id), 'Enter a whole number above 0.');
  }
  const { error } = await supabase.rpc('place_auction_bid', { p_league_id: id, p_owner_id: ownerId, p_amount: amount });
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Jump bid from the "custom amount" form, where the owner is picked from a list. */
export async function placeCustomBid(id: string, formData: FormData) {
  const ownerId = String(formData.get('ownerId') ?? '');
  if (!ownerId) return fail(roomPath(id), 'Pick which owner is bidding.');
  return placeBid(id, ownerId, formData);
}

export async function sellCurrentPlayer(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase.rpc('sell_current_auction_player', { p_league_id: id });
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

export async function passCurrentPlayer(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase.rpc('pass_current_auction_player', { p_league_id: id });
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Clears the bids on the player on the block, back to their base price. */
export async function resetBidding(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase.rpc('reset_auction_bidding', { p_league_id: id });
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Takes the player on the block back into the pool without a decision. */
export async function withdrawCurrentPlayer(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase
    .from('auction_leagues')
    .update({ current_player_id: null, current_bid: null, current_bidder_id: null, call_stage: 0 })
    .eq('id', id);
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Undo a sale made by mistake: the player goes back into the pool and the money back to the owner. */
export async function undoSale(id: string, playerId: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase
    .from('auction_players')
    .update({ status: 'available', owner_id: null, sold_price: null, sold_at: null, retained: false })
    .eq('id', playerId)
    .eq('league_id', id)
    .eq('status', 'sold');
  if (error) return fail(roomPath(id), error.message);
  // A finished auction with a player back in the pool is live again.
  await supabase.from('auction_leagues').update({ status: 'live' }).eq('id', id).eq('status', 'complete');
  done(id, roomPath(id));
}

/** Second round: every unsold player goes back into the pool at their base price. */
export async function bringBackUnsold(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase
    .from('auction_players')
    .update({ status: 'available' })
    .eq('league_id', id)
    .eq('status', 'unsold');
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

export async function finishAuction(id: string) {
  const { supabase } = await requireOrganizer();
  const { data: league } = await supabase.from('auction_leagues').select('current_player_id').eq('id', id).maybeSingle();
  if (league?.current_player_id) return fail(roomPath(id), 'Sell or pass the player on the block first.');
  const { error } = await supabase.from('auction_leagues').update({ status: 'complete' }).eq('id', id).eq('status', 'live');
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

export async function reopenAuction(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase.from('auction_leagues').update({ status: 'live' }).eq('id', id).eq('status', 'complete');
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Takes back the most recent bid on the player on the block. */
export async function undoLastBid(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase.rpc('undo_last_auction_bid', { p_league_id: id });
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** "Going once" (1), "going twice" (2), or back to no call (0). Shown on the big screen. */
export async function setCallStage(id: string, stage: number) {
  const { supabase } = await requireOrganizer();
  if (![0, 1, 2].includes(stage)) return fail(roomPath(id), 'Unknown call.');
  const { error } = await supabase
    .from('auction_leagues')
    .update({ call_stage: stage })
    .eq('id', id)
    .not('current_bid', 'is', null);
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Lets owners bid from their private links (or stops them). */
export async function setOwnerBidding(id: string, on: boolean) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase.from('auction_leagues').update({ owner_bidding: on }).eq('id', id);
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

// ---------------------------------------------------------------- matches

export async function generateFixtures(id: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const gamesPerTie = wholeNumber(formData.get('gamesPerTie'));
  const legs = formData.get('legs') === '2' ? 2 : 1;
  if (gamesPerTie === null || gamesPerTie < 1 || gamesPerTie > 9) {
    return fail(matchesPath(id), 'Games per tie must be between 1 and 9.');
  }

  const [{ data: league }, { data: owners }, { count: existing }] = await Promise.all([
    supabase.from('auction_leagues').select('status').eq('id', id).maybeSingle(),
    supabase.from('auction_owners').select('id').eq('league_id', id).order('created_at', { ascending: true }),
    supabase.from('auction_ties').select('id', { count: 'exact', head: true }).eq('league_id', id),
  ]);
  if (!league) return fail('/auctions', 'Auction not found.');
  if (league.status !== 'complete') return fail(matchesPath(id), 'Finish the auction first, so the squads are final.');
  if ((existing ?? 0) > 0) return fail(matchesPath(id), 'Fixtures already exist. Clear them first to make new ones.');
  if ((owners ?? []).length < 2) return fail(matchesPath(id), 'You need at least 2 teams.');

  const { error: leagueError } = await supabase.from('auction_leagues').update({ games_per_tie: gamesPerTie }).eq('id', id);
  if (leagueError) return fail(matchesPath(id), leagueError.message);

  const fixtures = generateTieFixtures((owners ?? []).map((o) => o.id), legs);
  const { data: ties, error } = await supabase
    .from('auction_ties')
    .insert(fixtures.map((f) => ({ league_id: id, round: f.round, home_owner_id: f.homeOwnerId, away_owner_id: f.awayOwnerId })))
    .select('id');
  if (error || !ties) return fail(matchesPath(id), error?.message ?? 'Could not create fixtures.');

  const { error: gamesError } = await supabase.from('auction_tie_games').insert(
    ties.flatMap((t) =>
      Array.from({ length: gamesPerTie }, (_, i) => ({ league_id: id, tie_id: t.id, game_no: i + 1 }))
    )
  );
  if (gamesError) return fail(matchesPath(id), gamesError.message);
  done(id, matchesPath(id));
}

/** Deletes all fixtures, but only while no game has a score (so no result is ever lost). */
export async function clearFixtures(id: string) {
  const { supabase } = await requireOrganizer();
  const { count } = await supabase
    .from('auction_tie_games')
    .select('id', { count: 'exact', head: true })
    .eq('league_id', id)
    .eq('status', 'complete');
  if ((count ?? 0) > 0) return fail(matchesPath(id), 'Scores have been entered, so the fixtures can’t be cleared.');
  const { error } = await supabase.from('auction_ties').delete().eq('league_id', id);
  if (error) return fail(matchesPath(id), error.message);
  done(id, matchesPath(id));
}

/** Saves one game's score and (optional) line-ups. Leave both scores empty to clear it. */
export async function saveTieGame(id: string, gameId: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const rawHome = formData.get('homeScore');
  const rawAway = formData.get('awayScore');
  const home = wholeNumber(rawHome);
  const away = wholeNumber(rawAway);
  const bothEmpty = String(rawHome ?? '').trim() === '' && String(rawAway ?? '').trim() === '';
  if (!bothEmpty) {
    if (home === null || away === null || home < 0 || away < 0) {
      return fail(matchesPath(id), 'Enter both scores as whole numbers.');
    }
    if (home === away) return fail(matchesPath(id), 'A game can’t end level. Check the score.');
  }
  const player = (name: string) => String(formData.get(name) ?? '') || null;

  const { error } = await supabase
    .from('auction_tie_games')
    .update({
      home_score: bothEmpty ? null : home,
      away_score: bothEmpty ? null : away,
      status: bothEmpty ? 'pending' : 'complete',
      home_player_1_id: player('home1'),
      home_player_2_id: player('home2'),
      away_player_1_id: player('away1'),
      away_player_2_id: player('away2'),
    })
    .eq('id', gameId)
    .eq('league_id', id);
  if (error) return fail(matchesPath(id), error.message);
  done(id, `${matchesPath(id)}#game-${gameId}`);
}
