'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireOrganizer, requireOwner } from '@/lib/supabase/requireOrganizer';

const setupPath = (id: string) => `/auctions/${id}`;
const roomPath = (id: string) => `/auctions/${id}/room`;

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
  revalidatePath(`/a/${id}`);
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

/** Saves every edited base price on the setup page in one go (fields named price:<playerId>). */
export async function saveBasePrices(id: string, formData: FormData) {
  const { supabase } = await requireOrganizer();
  const updates: { playerId: string; price: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith('price:')) continue;
    const price = wholeNumber(value);
    if (price === null || price <= 0) return fail(setupPath(id), 'Every base price must be a whole number above 0.');
    updates.push({ playerId: key.slice('price:'.length), price });
  }

  const results = await Promise.all(
    updates.map(({ playerId, price }) =>
      supabase
        .from('auction_players')
        .update({ base_price: price })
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
  const { error } = await supabase
    .from('auction_leagues')
    .update({ current_bid: null, current_bidder_id: null })
    .eq('id', id);
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Takes the player on the block back into the pool without a decision. */
export async function withdrawCurrentPlayer(id: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase
    .from('auction_leagues')
    .update({ current_player_id: null, current_bid: null, current_bidder_id: null })
    .eq('id', id);
  if (error) return fail(roomPath(id), error.message);
  done(id, roomPath(id));
}

/** Undo a sale made by mistake: the player goes back into the pool and the money back to the owner. */
export async function undoSale(id: string, playerId: string) {
  const { supabase } = await requireOrganizer();
  const { error } = await supabase
    .from('auction_players')
    .update({ status: 'available', owner_id: null, sold_price: null, sold_at: null })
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
