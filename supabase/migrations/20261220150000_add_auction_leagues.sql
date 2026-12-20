-- IPL-style auction leagues: the organiser names the team owners, gives every owner
-- the same kitty (budget), puts a base price on each player, then runs a live auction
-- where owners bid and the highest bid buys the player out of that owner's kitty.
--
-- Three tables:
--   auction_leagues  -- the league, its rules, and the live "on the block" state
--   auction_owners   -- one row per team owner
--   auction_players  -- one row per player in the pool, with base price and sale
--
-- The budget rules live in SQL (auction_owner_max_bid and the bid/sell functions
-- below), not only in the app, so a stale screen or a second device can never push an
-- owner over their kitty. lib/auction/budget.ts mirrors the same rules for display.

create table public.auction_leagues (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.organizers(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  kitty integer not null check (kitty > 0),
  -- Display label for the money, e.g. 'pts', 'AED', 'Cr'. Purely cosmetic.
  currency text not null default 'pts' check (length(trim(currency)) between 1 and 8),
  min_squad integer not null default 2 check (min_squad >= 1),
  max_squad integer not null default 6,
  bid_increment integer not null default 10 check (bid_increment > 0),
  status text not null default 'setup' check (status in ('setup', 'live', 'complete')),
  -- Live auction state: the player currently up for bidding, the standing bid and
  -- who holds it. All three are null between players.
  current_player_id uuid,
  current_bid integer check (current_bid is null or current_bid > 0),
  current_bidder_id uuid,
  created_at timestamptz not null default now(),
  check (max_squad >= min_squad),
  check ((current_bid is null) = (current_bidder_id is null))
);

create table public.auction_owners (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.auction_leagues(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  team_name text not null check (length(trim(team_name)) > 0),
  created_at timestamptz not null default now()
);

create table public.auction_players (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.auction_leagues(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  base_price integer not null check (base_price > 0),
  status text not null default 'available' check (status in ('available', 'sold', 'unsold')),
  -- Default (no action) rather than set null: an owner who has bought players can't
  -- be deleted out from under their squad; the app only allows removing owners
  -- before the auction starts. Deleting a whole league still cascades cleanly.
  owner_id uuid references public.auction_owners(id),
  sold_price integer check (sold_price is null or sold_price > 0),
  sold_at timestamptz,
  created_at timestamptz not null default now(),
  unique (league_id, person_id),
  check ((status = 'sold') = (owner_id is not null)),
  check ((status = 'sold') = (sold_price is not null))
);

alter table public.auction_leagues
  add constraint auction_leagues_current_player_fk
    foreign key (current_player_id) references public.auction_players(id) on delete set null,
  add constraint auction_leagues_current_bidder_fk
    foreign key (current_bidder_id) references public.auction_owners(id) on delete set null;

create index auction_leagues_organizer_id_idx on public.auction_leagues (organizer_id);
create index auction_owners_league_id_idx on public.auction_owners (league_id);
create index auction_players_league_id_idx on public.auction_players (league_id);
create index auction_players_owner_id_idx on public.auction_players (owner_id);
create index auction_players_person_id_idx on public.auction_players (person_id);

-- Membership helper for the two child tables (security definer so it can read
-- auction_leagues without RLS recursion, the same pattern as is_organizer_member).
create or replace function public.is_auction_league_member(p_league_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.auction_leagues l
    where l.id = p_league_id and l.organizer_id = public.current_organizer_id()
  );
$$;

alter table public.auction_leagues enable row level security;
alter table public.auction_owners enable row level security;
alter table public.auction_players enable row level security;

-- Readable by anyone, like tournaments: the public auction page (/a/[id]) lets owners
-- follow the auction and their squads from their own phones without signing in.
create policy "auction_leagues_select_all" on public.auction_leagues for select using (true);
create policy "auction_owners_select_all" on public.auction_owners for select using (true);
create policy "auction_players_select_all" on public.auction_players for select using (true);

-- Writes: any member of the workspace (owner or guest) can set up and run an
-- auction, matching how guests can run tournaments. Deleting a whole auction league
-- is owner-only, matching cancelTournament.
create policy "auction_leagues_insert_member" on public.auction_leagues
  for insert with check (organizer_id = public.current_organizer_id());
create policy "auction_leagues_update_member" on public.auction_leagues
  for update using (organizer_id = public.current_organizer_id())
  with check (organizer_id = public.current_organizer_id());
create policy "auction_leagues_delete_owner" on public.auction_leagues
  for delete using (
    organizer_id = public.current_organizer_id()
    and public.current_organizer_role() = 'owner'
  );

create policy "auction_owners_insert_member" on public.auction_owners
  for insert with check (public.is_auction_league_member(league_id));
create policy "auction_owners_update_member" on public.auction_owners
  for update using (public.is_auction_league_member(league_id))
  with check (public.is_auction_league_member(league_id));
create policy "auction_owners_delete_member" on public.auction_owners
  for delete using (public.is_auction_league_member(league_id));

create policy "auction_players_insert_member" on public.auction_players
  for insert with check (public.is_auction_league_member(league_id));
create policy "auction_players_update_member" on public.auction_players
  for update using (public.is_auction_league_member(league_id))
  with check (public.is_auction_league_member(league_id));
create policy "auction_players_delete_member" on public.auction_players
  for delete using (public.is_auction_league_member(league_id));

-- Anonymous visitors only ever read (the public page); revoke the default write
-- grants Supabase gives anon on every new table, as earlier migrations do.
revoke insert, update, delete on public.auction_leagues from anon;
revoke insert, update, delete on public.auction_owners from anon;
revoke insert, update, delete on public.auction_players from anon;

-- The most this owner may bid on the player currently on the block. Mirrors maxBid()
-- in lib/auction/budget.ts: the kitty left, minus the cheapest base price still in the
-- pool held back for every minimum-squad slot the owner would still need to fill after
-- this buy. 0 when the squad is already full.
create or replace function public.auction_owner_max_bid(p_owner_id uuid)
returns integer
language sql
stable
set search_path = public
as $$
  with owner_row as (
    select o.league_id from public.auction_owners o where o.id = p_owner_id
  ),
  league as (
    select l.* from public.auction_leagues l join owner_row on owner_row.league_id = l.id
  ),
  purse as (
    select coalesce(sum(p.sold_price), 0)::integer as spent, count(*)::integer as squad
    from public.auction_players p
    where p.owner_id = p_owner_id and p.status = 'sold'
  ),
  reserve as (
    select coalesce(min(p.base_price), 0)::integer as price
    from public.auction_players p, league
    where p.league_id = league.id
      and p.status in ('available', 'unsold')
      and p.id is distinct from league.current_player_id
  )
  select case
    when purse.squad >= league.max_squad then 0
    else greatest(0, league.kitty - purse.spent - greatest(0, league.min_squad - purse.squad - 1) * reserve.price)
  end
  from league, purse, reserve;
$$;

-- Puts a player up for bidding. p_player_id null picks a random available player.
-- Security invoker (the default): every read and write below goes through the
-- caller's own RLS, so only members of the league's workspace can run it.
create or replace function public.put_auction_player_up(p_league_id uuid, p_player_id uuid default null)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
  v_player_id uuid;
begin
  select * into v_league from public.auction_leagues where id = p_league_id for update;
  if not found then
    raise exception 'Auction not found';
  end if;
  if v_league.status <> 'live' then
    raise exception 'The auction is not live.';
  end if;
  if v_league.current_bid is not null then
    raise exception 'Sell or pass the current player first: they already have a bid.';
  end if;

  if p_player_id is null then
    select id into v_player_id from public.auction_players
    where league_id = p_league_id and status = 'available'
    order by random()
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

  update public.auction_leagues
  set current_player_id = v_player_id, current_bid = null, current_bidder_id = null
  where id = p_league_id;

  return v_player_id;
end;
$$;

-- Places a bid for an owner on the player on the block. p_amount null means "the next
-- step": the base price for the opening bid, otherwise the standing bid plus the
-- league's increment. The league row is locked so two quick taps can't both win.
create or replace function public.place_auction_bid(p_league_id uuid, p_owner_id uuid, p_amount integer default null)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
  v_base integer;
  v_amount integer;
  v_max integer;
begin
  select * into v_league from public.auction_leagues where id = p_league_id for update;
  if not found then
    raise exception 'Auction not found';
  end if;
  if v_league.status <> 'live' or v_league.current_player_id is null then
    raise exception 'No player is up for bidding.';
  end if;
  if not exists (select 1 from public.auction_owners where id = p_owner_id and league_id = p_league_id) then
    raise exception 'Owner not found in this auction.';
  end if;
  if v_league.current_bidder_id = p_owner_id then
    raise exception 'This owner already has the highest bid.';
  end if;

  select base_price into v_base from public.auction_players where id = v_league.current_player_id;
  v_amount := coalesce(
    p_amount,
    case when v_league.current_bid is null then v_base else v_league.current_bid + v_league.bid_increment end
  );

  if v_amount <= 0 then
    raise exception 'Enter a whole number above 0.';
  end if;
  if v_league.current_bid is null and v_amount < v_base then
    raise exception 'The opening bid must be at least the base price (%).', v_base;
  end if;
  if v_league.current_bid is not null and v_amount <= v_league.current_bid then
    raise exception 'The bid must be higher than %.', v_league.current_bid;
  end if;

  v_max := public.auction_owner_max_bid(p_owner_id);
  if v_amount > v_max then
    if v_max = 0 then
      raise exception 'This owner can''t bid: their squad is full or their kitty is used up.';
    end if;
    raise exception 'Too high for this owner: the most they can bid is %.', v_max;
  end if;

  update public.auction_leagues
  set current_bid = v_amount, current_bidder_id = p_owner_id
  where id = p_league_id;

  return v_amount;
end;
$$;

-- Hammer down: the player on the block goes to the highest bidder at the standing bid.
create or replace function public.sell_current_auction_player(p_league_id uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
begin
  select * into v_league from public.auction_leagues where id = p_league_id for update;
  if not found then
    raise exception 'Auction not found';
  end if;
  if v_league.current_player_id is null or v_league.current_bid is null then
    raise exception 'There is no bid to sell to.';
  end if;
  -- Re-checked at the hammer in case something changed since the bid (e.g. a sale
  -- was undone on another device and the reserve moved).
  if v_league.current_bid > public.auction_owner_max_bid(v_league.current_bidder_id) then
    raise exception 'That bid is now over the owner''s limit. Reset the bidding.';
  end if;

  update public.auction_players
  set status = 'sold', owner_id = v_league.current_bidder_id, sold_price = v_league.current_bid, sold_at = now()
  where id = v_league.current_player_id;

  update public.auction_leagues
  set current_player_id = null, current_bid = null, current_bidder_id = null
  where id = p_league_id;
end;
$$;

-- No bids: the player on the block goes unsold (they can come back in a later round).
create or replace function public.pass_current_auction_player(p_league_id uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_league public.auction_leagues%rowtype;
begin
  select * into v_league from public.auction_leagues where id = p_league_id for update;
  if not found then
    raise exception 'Auction not found';
  end if;
  if v_league.current_player_id is null then
    raise exception 'No player is up for bidding.';
  end if;
  if v_league.current_bid is not null then
    raise exception 'This player has a bid: sell them, or reset the bidding first.';
  end if;

  update public.auction_players set status = 'unsold' where id = v_league.current_player_id;

  update public.auction_leagues
  set current_player_id = null, current_bid = null, current_bidder_id = null
  where id = p_league_id;
end;
$$;

revoke execute on function public.auction_owner_max_bid(uuid) from public;
revoke execute on function public.put_auction_player_up(uuid, uuid) from public;
revoke execute on function public.place_auction_bid(uuid, uuid, integer) from public;
revoke execute on function public.sell_current_auction_player(uuid) from public;
revoke execute on function public.pass_current_auction_player(uuid) from public;
grant execute on function public.auction_owner_max_bid(uuid) to authenticated;
grant execute on function public.put_auction_player_up(uuid, uuid) to authenticated;
grant execute on function public.place_auction_bid(uuid, uuid, integer) to authenticated;
grant execute on function public.sell_current_auction_player(uuid) to authenticated;
grant execute on function public.pass_current_auction_player(uuid) to authenticated;
