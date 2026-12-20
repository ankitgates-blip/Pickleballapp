-- Auction league upgrades (see 20261220150000_add_auction_leagues.sql for the base):
--   * price bands (tiers) and IPL-style sets: Marquee, Gold, Silver, Bronze
--   * retained players: owners keep a player at a fixed price before bidding
--   * bid history, with undo of the last bid
--   * "going once / going twice" call and the last sale, for the big screen
--   * private per-owner bidding links, so owners can bid from their own phones
--   * matches between auction teams: ties of several doubles games, and a table

-- ---------------------------------------------------------------- columns

alter table public.auction_players
  add column tier text check (tier in ('marquee', 'gold', 'silver', 'bronze')),
  add column retained boolean not null default false,
  add constraint auction_players_retained_is_sold check (not retained or status = 'sold');

alter table public.auction_leagues
  add column games_per_tie integer not null default 3 check (games_per_tie between 1 and 9),
  -- When on, owners can bid from their private links; when off, only the organiser
  -- enters bids. Off by default so nothing changes until the organiser opts in.
  add column owner_bidding boolean not null default false,
  -- 0 = no call, 1 = "going once", 2 = "going twice". Any new bid resets it.
  add column call_stage integer not null default 0 check (call_stage between 0 and 2),
  add column last_sold_player_id uuid references public.auction_players(id) on delete set null,
  add column last_sold_at timestamptz;

-- The owner's private bidding link. It must never be readable by the public, so
-- SELECT on auction_owners is narrowed to the other columns below and the organiser
-- reads tokens through auction_owner_links() instead.
alter table public.auction_owners
  add column bid_token uuid not null default gen_random_uuid();
create unique index auction_owners_bid_token_idx on public.auction_owners (bid_token);

revoke select on public.auction_owners from anon, authenticated;
grant select (id, league_id, name, team_name, created_at) on public.auction_owners to anon, authenticated;

-- ---------------------------------------------------------------- bid history

create table public.auction_bids (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.auction_leagues(id) on delete cascade,
  player_id uuid not null references public.auction_players(id) on delete cascade,
  owner_id uuid not null references public.auction_owners(id) on delete cascade,
  amount integer not null check (amount > 0),
  -- clock_timestamp, not now(): two bids in one transaction must still order.
  created_at timestamptz not null default clock_timestamp()
);
create index auction_bids_league_player_idx on public.auction_bids (league_id, player_id, created_at);
create index auction_bids_owner_id_idx on public.auction_bids (owner_id);

alter table public.auction_bids enable row level security;
create policy "auction_bids_select_all" on public.auction_bids for select using (true);
-- No write policies: bids are only ever written by the security definer functions
-- below, which do their own membership or token checks.
revoke insert, update, delete on public.auction_bids from anon, authenticated;

-- ---------------------------------------------------------------- matches

create table public.auction_ties (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.auction_leagues(id) on delete cascade,
  round integer not null check (round >= 1),
  home_owner_id uuid not null references public.auction_owners(id) on delete cascade,
  away_owner_id uuid not null references public.auction_owners(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (home_owner_id <> away_owner_id)
);

create table public.auction_tie_games (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.auction_leagues(id) on delete cascade,
  tie_id uuid not null references public.auction_ties(id) on delete cascade,
  game_no integer not null check (game_no >= 1),
  -- Optional line-ups: who played this doubles game for each side.
  home_player_1_id uuid references public.auction_players(id) on delete set null,
  home_player_2_id uuid references public.auction_players(id) on delete set null,
  away_player_1_id uuid references public.auction_players(id) on delete set null,
  away_player_2_id uuid references public.auction_players(id) on delete set null,
  home_score integer check (home_score is null or home_score >= 0),
  away_score integer check (away_score is null or away_score >= 0),
  status text not null default 'pending' check (status in ('pending', 'complete')),
  unique (tie_id, game_no),
  check ((status = 'complete') = (home_score is not null and away_score is not null))
);

create index auction_ties_league_id_idx on public.auction_ties (league_id);
create index auction_ties_home_owner_id_idx on public.auction_ties (home_owner_id);
create index auction_ties_away_owner_id_idx on public.auction_ties (away_owner_id);
create index auction_tie_games_league_id_idx on public.auction_tie_games (league_id);
create index auction_tie_games_tie_id_idx on public.auction_tie_games (tie_id);

alter table public.auction_ties enable row level security;
alter table public.auction_tie_games enable row level security;

create policy "auction_ties_select_all" on public.auction_ties for select using (true);
create policy "auction_ties_insert_member" on public.auction_ties
  for insert with check (public.is_auction_league_member(league_id));
create policy "auction_ties_delete_member" on public.auction_ties
  for delete using (public.is_auction_league_member(league_id));

create policy "auction_tie_games_select_all" on public.auction_tie_games for select using (true);
create policy "auction_tie_games_insert_member" on public.auction_tie_games
  for insert with check (public.is_auction_league_member(league_id));
create policy "auction_tie_games_update_member" on public.auction_tie_games
  for update using (public.is_auction_league_member(league_id))
  with check (public.is_auction_league_member(league_id));
create policy "auction_tie_games_delete_member" on public.auction_tie_games
  for delete using (public.is_auction_league_member(league_id));

revoke insert, update, delete on public.auction_ties from anon;
revoke insert, update, delete on public.auction_tie_games from anon;

-- ---------------------------------------------------------------- functions
--
-- Every auction-room function is now security definer, because they write
-- auction_bids (which has no write policies). Each one checks membership itself
-- with auction_require_member(), or, for owner phone bids, the owner's token.

create or replace function public.auction_require_member(p_league_id uuid)
returns public.auction_leagues
language plpgsql
security definer
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
begin
  select * into v_league from public.auction_leagues
  where id = p_league_id and organizer_id = public.current_organizer_id()
  for update;
  if not found then
    raise exception 'Auction not found';
  end if;
  return v_league;
end;
$$;

-- The bid itself, shared by the organiser path and the owner-phone path. The league
-- row must already be locked by the caller. p_expected_player guards a phone tap
-- that was aimed at a player who has since been sold.
create or replace function public.auction_apply_bid(
  p_league public.auction_leagues,
  p_owner_id uuid,
  p_amount integer,
  p_expected_player uuid
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base integer;
  v_amount integer;
  v_max integer;
begin
  if p_league.status <> 'live' or p_league.current_player_id is null then
    raise exception 'No player is up for bidding.';
  end if;
  if p_expected_player is not null and p_expected_player <> p_league.current_player_id then
    raise exception 'That player is no longer up for bidding.';
  end if;
  if not exists (select 1 from public.auction_owners where id = p_owner_id and league_id = p_league.id) then
    raise exception 'Owner not found in this auction.';
  end if;
  if p_league.current_bidder_id = p_owner_id then
    raise exception 'This owner already has the highest bid.';
  end if;

  select base_price into v_base from public.auction_players where id = p_league.current_player_id;
  v_amount := coalesce(
    p_amount,
    case when p_league.current_bid is null then v_base else p_league.current_bid + p_league.bid_increment end
  );

  if v_amount <= 0 then
    raise exception 'Enter a whole number above 0.';
  end if;
  if p_league.current_bid is null and v_amount < v_base then
    raise exception 'The opening bid must be at least the base price (%).', v_base;
  end if;
  if p_league.current_bid is not null and v_amount <= p_league.current_bid then
    raise exception 'The bid must be higher than %.', p_league.current_bid;
  end if;

  v_max := public.auction_owner_max_bid(p_owner_id);
  if v_amount > v_max then
    if v_max = 0 then
      raise exception 'This owner can''t bid: their squad is full or their kitty is used up.';
    end if;
    raise exception 'Too high for this owner: the most they can bid is %.', v_max;
  end if;

  insert into public.auction_bids (league_id, player_id, owner_id, amount)
  values (p_league.id, p_league.current_player_id, p_owner_id, v_amount);

  update public.auction_leagues
  set current_bid = v_amount, current_bidder_id = p_owner_id, call_stage = 0
  where id = p_league.id;

  return v_amount;
end;
$$;

-- Organiser bid (replaces the invoker version from the base migration).
create or replace function public.place_auction_bid(p_league_id uuid, p_owner_id uuid, p_amount integer default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.auction_apply_bid(public.auction_require_member(p_league_id), p_owner_id, p_amount, null);
end;
$$;

-- Owner bid from their private link. Works without signing in: the token is the
-- credential. Only allowed while the organiser has phone bidding switched on.
create or replace function public.place_owner_auction_bid(p_token uuid, p_player_id uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner public.auction_owners%rowtype;
  v_league public.auction_leagues%rowtype;
begin
  select * into v_owner from public.auction_owners where bid_token = p_token;
  if not found then
    raise exception 'This bidding link is not valid.';
  end if;
  select * into v_league from public.auction_leagues where id = v_owner.league_id for update;
  if not v_league.owner_bidding then
    raise exception 'Bidding from phones is switched off. Tell the auctioneer your bid.';
  end if;
  if p_amount is null then
    raise exception 'Enter a bid amount.';
  end if;
  return public.auction_apply_bid(v_league, v_owner.id, p_amount, p_player_id);
end;
$$;

-- Organiser-only: each owner's private bidding token.
create or replace function public.auction_owner_links(p_league_id uuid)
returns table (owner_id uuid, bid_token uuid)
language sql
security definer
set search_path = public
stable
as $$
  select o.id, o.bid_token
  from public.auction_owners o
  join public.auction_leagues l on l.id = o.league_id
  where o.league_id = p_league_id and l.organizer_id = public.current_organizer_id();
$$;

-- Owner page: resolve a token to its owner and league, without exposing the token.
create or replace function public.auction_owner_for_token(p_token uuid)
returns table (owner_id uuid, league_id uuid)
language sql
security definer
set search_path = public
stable
as $$
  select o.id, o.league_id from public.auction_owners o where o.bid_token = p_token;
$$;

-- Puts a player up for bidding. p_player_id null picks a random player from the
-- highest set that still has players: Marquee, then Gold, Silver, Bronze, then
-- players with no band.
create or replace function public.put_auction_player_up(p_league_id uuid, p_player_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
  v_player_id uuid;
begin
  v_league := public.auction_require_member(p_league_id);
  if v_league.status <> 'live' then
    raise exception 'The auction is not live.';
  end if;
  if v_league.current_bid is not null then
    raise exception 'Sell or pass the current player first: they already have a bid.';
  end if;

  if p_player_id is null then
    select id into v_player_id from public.auction_players
    where league_id = p_league_id and status = 'available'
    order by case tier when 'marquee' then 1 when 'gold' then 2 when 'silver' then 3 when 'bronze' then 4 else 5 end,
             random()
    limit 1;
    if v_player_id is null then
      raise exception 'No players are left in the pool.';
    end if;
  else
    select id into v_player_id from public.auction_players
    where id = p_player_id and league_id = p_league_id and status = 'available';
    if v_player_id is null then
      raise exception 'That player is not available.';
    end if;
  end if;

  -- A player coming back in a later round starts with a clean bid history.
  delete from public.auction_bids where player_id = v_player_id;

  update public.auction_leagues
  set current_player_id = v_player_id, current_bid = null, current_bidder_id = null, call_stage = 0
  where id = p_league_id;

  return v_player_id;
end;
$$;

create or replace function public.sell_current_auction_player(p_league_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
begin
  v_league := public.auction_require_member(p_league_id);
  if v_league.current_player_id is null or v_league.current_bid is null then
    raise exception 'There is no bid to sell to.';
  end if;
  if v_league.current_bid > public.auction_owner_max_bid(v_league.current_bidder_id) then
    raise exception 'That bid is now over the owner''s limit. Reset the bidding.';
  end if;

  update public.auction_players
  set status = 'sold', owner_id = v_league.current_bidder_id, sold_price = v_league.current_bid, sold_at = now()
  where id = v_league.current_player_id;

  update public.auction_leagues
  set current_player_id = null, current_bid = null, current_bidder_id = null, call_stage = 0,
      last_sold_player_id = v_league.current_player_id, last_sold_at = now()
  where id = p_league_id;
end;
$$;

create or replace function public.pass_current_auction_player(p_league_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
begin
  v_league := public.auction_require_member(p_league_id);
  if v_league.current_player_id is null then
    raise exception 'No player is up for bidding.';
  end if;
  if v_league.current_bid is not null then
    raise exception 'This player has a bid: sell them, or reset the bidding first.';
  end if;

  update public.auction_players set status = 'unsold' where id = v_league.current_player_id;

  update public.auction_leagues
  set current_player_id = null, current_bid = null, current_bidder_id = null, call_stage = 0
  where id = p_league_id;
end;
$$;

-- Takes back the most recent bid on the player on the block; the bid before it
-- (if any) becomes the standing bid again.
create or replace function public.undo_last_auction_bid(p_league_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
  v_last uuid;
  v_prev public.auction_bids%rowtype;
begin
  v_league := public.auction_require_member(p_league_id);
  if v_league.current_player_id is null then
    raise exception 'No player is up for bidding.';
  end if;

  select id into v_last from public.auction_bids
  where player_id = v_league.current_player_id
  order by created_at desc
  limit 1;
  if v_last is null then
    raise exception 'There are no bids to undo.';
  end if;
  delete from public.auction_bids where id = v_last;

  select * into v_prev from public.auction_bids
  where player_id = v_league.current_player_id
  order by created_at desc
  limit 1;

  update public.auction_leagues
  set current_bid = v_prev.amount, current_bidder_id = v_prev.owner_id, call_stage = 0
  where id = p_league_id;
end;
$$;

-- Clears every bid on the player on the block, back to their base price.
create or replace function public.reset_auction_bidding(p_league_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
begin
  v_league := public.auction_require_member(p_league_id);
  if v_league.current_player_id is not null then
    delete from public.auction_bids where player_id = v_league.current_player_id;
  end if;
  update public.auction_leagues
  set current_bid = null, current_bidder_id = null, call_stage = 0
  where id = p_league_id;
end;
$$;

-- Supabase's default privileges grant EXECUTE on every new function straight to anon
-- and authenticated (not only via PUBLIC), so the internal helpers are revoked from
-- all three explicitly: auction_apply_bid in particular skips the membership check
-- and must only ever be reached through the wrappers above.
revoke execute on function public.auction_require_member(uuid) from public, anon, authenticated;
revoke execute on function public.auction_apply_bid(public.auction_leagues, uuid, integer, uuid) from public, anon, authenticated;
revoke execute on function public.place_owner_auction_bid(uuid, uuid, integer) from public;
revoke execute on function public.auction_owner_links(uuid) from public, anon;
revoke execute on function public.auction_owner_for_token(uuid) from public;
revoke execute on function public.undo_last_auction_bid(uuid) from public, anon;
revoke execute on function public.reset_auction_bidding(uuid) from public, anon;
-- The organiser functions from the base migration became security definer above;
-- they check membership themselves, but anon has no business calling them at all.
revoke execute on function public.place_auction_bid(uuid, uuid, integer) from anon;
revoke execute on function public.put_auction_player_up(uuid, uuid) from anon;
revoke execute on function public.sell_current_auction_player(uuid) from anon;
revoke execute on function public.pass_current_auction_player(uuid) from anon;

grant execute on function public.place_owner_auction_bid(uuid, uuid, integer) to anon, authenticated;
grant execute on function public.auction_owner_for_token(uuid) to anon, authenticated;
grant execute on function public.auction_owner_links(uuid) to authenticated;
grant execute on function public.undo_last_auction_bid(uuid) to authenticated;
grant execute on function public.reset_auction_bidding(uuid) to authenticated;
-- The owner phone page shows each owner their own limit, so anon needs this too.
grant execute on function public.auction_owner_max_bid(uuid) to anon;
