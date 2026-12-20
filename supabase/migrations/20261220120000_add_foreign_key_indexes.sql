-- Performance: index the foreign-key columns every page filters on.
--
-- Postgres does not create an index for a foreign key automatically, so until now
-- every "all matches/teams/players for this tournament" and "everything for this
-- organizer" lookup was a full scan of the table. That is cheap while the tables are
-- tiny, but it gets slower with every league played. These indexes make those
-- lookups stay fast as the history grows. Adding them changes no data or behaviour.

create index if not exists matches_tournament_id_idx on public.matches (tournament_id);
create index if not exists teams_tournament_id_idx on public.teams (tournament_id);
create index if not exists players_tournament_id_idx on public.players (tournament_id);
create index if not exists players_person_id_idx on public.players (person_id);
create index if not exists tournaments_organizer_id_idx on public.tournaments (organizer_id);
create index if not exists tournaments_venue_id_date_idx on public.tournaments (venue_id, date);
create index if not exists people_organizer_id_idx on public.people (organizer_id);
create index if not exists player_of_the_month_person_id_idx on public.player_of_the_month (person_id);
