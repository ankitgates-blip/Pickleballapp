// apps/organizer-web/app/tournaments/[id]/roster/page.tsx
import { Clock, MapPin, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { requireOrganizer } from '@/lib/supabase/requireOrganizer';
import OrganizerShell from '@/app/components/OrganizerShell';
import TournamentNav from '@/app/components/TournamentNav';
import { cardClass, primaryButtonClass, accentButtonClass, pillClass, linkClass, headingClass } from '@/app/components/ui';
import { matchNamesToPeople } from '@/lib/people/matchNames';
import { TIME_SLOTS, timeslotLabel } from '@/lib/tournament/timeslots';
import { formatLabel, isIndividualFormat } from '@/lib/tournament/formats';
import { buildRosterTeams, buildUnpairedPlayerNames } from '@/lib/tournament/rosterExport';
import { isRosterFull } from '@/lib/tournament/capacity';
import { groupRsvpNames } from '@/lib/tournament/signupUpdateMessage';
import AlertBanner from '@/app/components/AlertBanner';
import ThreatBadge from '@/app/components/ThreatBadge';
import PersonAvatar from '@/app/components/PersonAvatar';
import { fetchOrganizerWinData, winPercentagesFromWinData } from '@/lib/stats/buildWinPercentageByPersonId';
import SaveButton from '@/app/components/SaveButton';
import CopyLinkButton from '../standings/CopyLinkButton';
import ShareRosterButton from './ShareRosterButton';
import ShareLeagueInviteButton from './ShareLeagueInviteButton';
import ShareSignupUpdateButton from './ShareSignupUpdateButton';
import MarkRosterSeen from './MarkRosterSeen';
import {
  startAddPlayers,
  confirmAddPlayers,
  addExistingPeople,
  removePlayer,
  updateTournamentDetails,
} from './actions';

export default async function RosterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pendingNames?: string }>;
}) {
  const { id } = await params;
  const { pendingNames } = await searchParams;
  const { supabase, organizer, role } = await requireOrganizer();

  // Every read on this page is independent of the others, so they all go out in one
  // parallel batch (the organizer-wide win-rate history included) instead of one
  // round trip after another.
  const [
    { data: tournament },
    { data: venues },
    { data: players },
    { data: teamsRaw },
    { data: allPeople },
    winData,
    { data: rsvps },
  ] = await Promise.all([
    supabase
      .from('tournaments')
      .select('name, date, format, completed_at, venue_id, timeslot, max_players, venues(name, contact_info)')
      .eq('id', id)
      .single(),
    supabase.from('venues').select('id, name').order('name'),
    supabase
      .from('players')
      .select('id, name, person_id')
      .eq('tournament_id', id)
      .order('created_at', { ascending: true }),
    supabase.from('teams').select('player_1_id, player_2_id').eq('tournament_id', id),
    supabase
      .from('people')
      .select('id, name, photo_url')
      .eq('organizer_id', organizer.id)
      .order('name', { ascending: true }),
    fetchOrganizerWinData(supabase, organizer.id),
    supabase
      .from('league_rsvps')
      .select('person_id, status, people(name)')
      .eq('tournament_id', id)
      .order('responded_at', { ascending: true }),
  ]);

  const isCompleted = Boolean(tournament?.completed_at);

  const venue = tournament?.venues as
    | { name: string; contact_info: string | null }
    | { name: string; contact_info: string | null }[]
    | null;
  const venueName = Array.isArray(venue) ? (venue[0]?.name ?? 'Pickleturf') : (venue?.name ?? 'Pickleturf');
  const venueContactInfo = Array.isArray(venue) ? (venue[0]?.contact_info ?? null) : (venue?.contact_info ?? null);

  const isIndividual = isIndividualFormat(tournament?.format ?? '');
  const teams = isIndividual ? [] : (teamsRaw ?? []);

  const rosterFull = isRosterFull(tournament?.max_players ?? null, (players ?? []).length);

  const winPercentageByPersonId = winPercentagesFromWinData(
    winData,
    (players ?? []).map((p) => p.person_id)
  );

  const photoUrlByPersonId = new Map((allPeople ?? []).map((p) => [p.id, p.photo_url as string | null]));

  const personIdsOnRoster = new Set(
    (players ?? []).map((p) => p.person_id).filter((personId): personId is string => Boolean(personId))
  );
  const availablePeople = (allPeople ?? []).filter((p) => !personIdsOnRoster.has(p.id));

  const playerById = new Map((players ?? []).map((p) => [p.id, p.name]));
  const rosterTeams = buildRosterTeams(teams ?? [], playerById);
  const unpairedPlayerNames = buildUnpairedPlayerNames(
    (players ?? []).map((p) => ({ id: p.id, name: p.name })),
    teams ?? []
  );
  const hasTeams = rosterTeams.length > 0;
  const allPlayerNames = (players ?? []).map((p) => p.name);

  // RSVP groups for the WhatsApp sign-up update. A confirmed spot is a players row; an
  // 'in' RSVP with no players row is the waiting list (see the league_rsvps migration).
  const rsvpGroups = groupRsvpNames(
    (rsvps ?? []).map((r) => {
      const person = r.people as { name: string } | { name: string }[] | null;
      return {
        personId: r.person_id as string,
        status: r.status as 'in' | 'out' | 'tentative',
        name: (Array.isArray(person) ? person[0]?.name : person?.name) ?? '',
      };
    }),
    personIdsOnRoster
  );

  const nameCounts = new Map<string, number>();
  for (const p of players ?? []) {
    const key = p.name.trim().toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  const duplicateNames = new Set(
    (players ?? [])
      .map((p) => p.name)
      .filter((name) => (nameCounts.get(name.trim().toLowerCase()) ?? 0) > 1)
  );

  if (pendingNames) {
    const names = pendingNames
      .split('\n')
      .map((n) => n.trim())
      .filter((n) => n.length > 0);

    const { data: existingPeople } = await supabase
      .from('people')
      .select('id, name')
      .eq('organizer_id', organizer.id);

    const { matched, newNames } = matchNamesToPeople(names, existingPeople ?? []);
    const confirmAddPlayersWithId = confirmAddPlayers.bind(null, id);

    return (
      <OrganizerShell
        organizerName={organizer.name}
        role={role}
        contextStrip={{ title: tournament?.name ?? '', dateLabel: tournament?.date ?? '', venueName }}
      >
        <TournamentNav tournamentId={id} current="roster" />
        <h1 className={`text-2xl ${headingClass} mb-6`}>Review Roster Additions</h1>

        <div className={`${cardClass} mb-6`}>
          <h2 className="text-lg font-bold text-ink mb-2">
            Matched to existing person ({matched.length})
          </h2>
          <ul className="flex flex-wrap gap-2 mb-4">
            {matched.map((m, i) => (
              <li key={i} className={`${pillClass} bg-navy-tint text-ink`}>
                {m.name}
              </li>
            ))}
            {matched.length === 0 && <li className="text-sm text-muted">None</li>}
          </ul>

          <h2 className="text-lg font-bold text-ink mb-2">New people ({newNames.length})</h2>
          <ul className="flex flex-wrap gap-2 mb-4">
            {newNames.map((name, i) => (
              <li key={i} className={`${pillClass} bg-amber-400/10 text-warn`}>
                {name}
              </li>
            ))}
            {newNames.length === 0 && <li className="text-sm text-muted">None</li>}
          </ul>

          {rosterFull ? (
            <div className="space-y-3">
              <AlertBanner tone="warning">
                All Slots Full — the roster filled up since you started this. These players can't
                be added.
              </AlertBanner>
              <Link href={`/tournaments/${id}/roster`} className={linkClass}>
                Back to roster
              </Link>
            </div>
          ) : (
            <form action={confirmAddPlayersWithId} className="flex items-center gap-4">
              <input type="hidden" name="names" value={pendingNames} />
              <SaveButton className={accentButtonClass} pendingLabel="Confirming…">
                Confirm
              </SaveButton>
              <Link href={`/tournaments/${id}/roster`} className={linkClass}>
                Cancel
              </Link>
            </form>
          )}
        </div>
      </OrganizerShell>
    );
  }

  const startAddPlayersWithId = startAddPlayers.bind(null, id);
  const addExistingPeopleWithId = addExistingPeople.bind(null, id);
  const updateTournamentDetailsWithId = updateTournamentDetails.bind(null, id);

  return (
    <OrganizerShell
      organizerName={organizer.name}
      role={role}
      contextStrip={{ title: tournament?.name ?? '', dateLabel: tournament?.date ?? '', venueName }}
    >
      <MarkRosterSeen tournamentId={id} playerCount={(players ?? []).length} />
      <TournamentNav tournamentId={id} current="roster" />
      <div className="flex items-center justify-between mb-6">
        <h1 className={`text-2xl ${headingClass}`}>Roster</h1>
        <CopyLinkButton tournamentId={id} />
      </div>

      <div className="mb-6 flex flex-wrap gap-3">
        <ShareLeagueInviteButton
          tournamentId={id}
          tournamentName={tournament?.name ?? ''}
          date={tournament?.date ?? ''}
          venueName={venueName}
          timeslotLabel={timeslotLabel(tournament?.timeslot ?? '')}
          format={tournament?.format ?? ''}
          venueContactInfo={venueContactInfo}
        />
        {((players ?? []).length > 0 || (rsvps ?? []).length > 0) && (
          <ShareSignupUpdateButton
            tournamentId={id}
            tournamentName={tournament?.name ?? ''}
            inNames={allPlayerNames}
            waitlistNames={rsvpGroups.waitlistNames}
            tentativeNames={rsvpGroups.tentativeNames}
            outNames={rsvpGroups.outNames}
          />
        )}
      </div>

      <div className="mb-6">
        <ShareRosterButton
          tournamentName={tournament?.name ?? ''}
          date={tournament?.date ?? ''}
          venueName={venueName}
          timeslotLabel={timeslotLabel(tournament?.timeslot ?? '')}
          formatLabel={formatLabel(tournament?.format ?? '')}
          hasTeams={hasTeams}
          rosterTeams={rosterTeams}
          unpairedPlayerNames={unpairedPlayerNames}
          allPlayerNames={allPlayerNames}
        />
      </div>

      {!isCompleted && role === 'owner' && (
        <div className={`${cardClass} mb-6`}>
          <h2 className="text-lg font-bold text-ink mb-2">League Details</h2>
          <form action={updateTournamentDetailsWithId} className="flex flex-col sm:flex-row gap-3">
            <select
              name="venueId"
              required
              defaultValue={tournament?.venue_id ?? ''}
              className="flex-1 rounded-lg border border-line bg-surface-2 text-ink px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
            >
              {(venues ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <select
              name="timeslot"
              required
              defaultValue={tournament?.timeslot ?? ''}
              className="flex-1 rounded-lg border border-line bg-surface-2 text-ink px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
            >
              {TIME_SLOTS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <input
              name="maxPlayers"
              type="number"
              min={1}
              placeholder="Max players"
              aria-label="Max players"
              defaultValue={tournament?.max_players ?? ''}
              className="w-32 rounded-lg border border-line bg-surface-2 text-ink px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
            />
            <SaveButton className={primaryButtonClass} pendingLabel="Saving…">
              Save
            </SaveButton>
          </form>
        </div>
      )}

      {role !== 'owner' && (
        <p className="text-sm text-page-ink-muted mb-6">
          <MapPin aria-hidden size={14} className="inline-block align-[-2px] mr-0.5" />{venueName} · <Clock aria-hidden size={14} className="inline-block align-[-2px] mr-0.5" />{timeslotLabel(tournament?.timeslot ?? '')}
        </p>
      )}

      {!isCompleted && !rosterFull && availablePeople.length > 0 && (
        <div className={`${cardClass} mb-6`}>
          <h2 className="text-lg font-bold text-ink mb-2">Add Existing Players</h2>
          <p className="text-sm text-ink-muted mb-3">
            Select players you've added before — no need to retype their names.
          </p>
          <form action={addExistingPeopleWithId} className="space-y-3">
            <div className="flex flex-wrap gap-3 max-h-48 overflow-y-auto">
              {availablePeople.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm cursor-pointer hover:border-navy-light"
                >
                  <input type="checkbox" name="personIds" value={p.id} className="accent-navy-mid" />
                  {p.name}
                </label>
              ))}
            </div>
            <SaveButton className={primaryButtonClass} pendingLabel="Adding…">
              Add Selected
            </SaveButton>
          </form>
        </div>
      )}

      {!isCompleted && !rosterFull && (
        <div className={`${cardClass} mb-6`}>
          <h2 className="text-lg font-bold text-ink mb-2">Add New Players</h2>
          <form action={startAddPlayersWithId} className="space-y-3">
            <textarea
              name="names"
              rows={8}
              placeholder="One player name per line"
              required
              className="w-full rounded-lg border border-line bg-surface-2 text-ink px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
            />
            <SaveButton className={primaryButtonClass} pendingLabel="Adding…">
              Add Players
            </SaveButton>
          </form>
        </div>
      )}

      {!isCompleted && rosterFull && (
        <AlertBanner tone="warning" className="mb-6">
          All Slots Full — no more sign up.
        </AlertBanner>
      )}

      <div className={cardClass}>
        <h2 className="text-lg font-bold text-ink mb-2">
          Players ({(players ?? []).length}
          {tournament?.max_players ? `/${tournament.max_players}` : ''})
        </h2>
        {duplicateNames.size > 0 && (
          <AlertBanner tone="warning" className="mb-3">
            <TriangleAlert aria-hidden size={14} className="inline-block align-[-2px] mr-1" />Duplicate name(s) — double-check pairing later:{' '}
            {Array.from(duplicateNames).join(', ')}
          </AlertBanner>
        )}
        <ul className="space-y-2">
          {(players ?? []).map((p) => {
            const removePlayerForPlayer = removePlayer.bind(null, id, p.id);
            return (
              <li
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-navy-tint px-3 py-2 text-sm font-semibold text-ink"
              >
                <span className="flex items-center gap-2.5 flex-wrap">
                  <PersonAvatar
                    photoUrl={p.person_id ? (photoUrlByPersonId.get(p.person_id) ?? null) : null}
                    name={p.name}
                    size={28}
                  />
                  {p.name}
                  <ThreatBadge
                    winPercentage={p.person_id ? (winPercentageByPersonId.get(p.person_id) ?? null) : null}
                  />
                </span>
                {!isCompleted && role === 'owner' && (
                  <form action={removePlayerForPlayer}>
                    <SaveButton
                      className="min-h-11 px-2 text-xs font-semibold text-accent hover:text-loss transition-colors disabled:opacity-50"
                      pendingLabel="Removing…"
                    >
                      Remove
                    </SaveButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-6">
        <Link href={`/tournaments/${id}/teams`} className="text-page-ink font-semibold hover:text-gold-bright hover:underline">
          Next: pair teams →
        </Link>
      </p>
    </OrganizerShell>
  );
}
