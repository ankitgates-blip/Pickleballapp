// apps/organizer-web/app/p/[id]/page.tsx
import HeadToHeadLists from '@/app/components/HeadToHeadLists';
import Image from 'next/image';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { buildPersonMatchRecords } from '@/lib/stats/buildPersonMatchRecords';
import { computePersonStats } from '@/lib/stats/personStats';
import { renderStars } from '@/lib/stats/starRating';
import { computeSkillRatings, skillScore, skillStars, isProvisional } from '@/lib/stats/skillRating';
import { renderTrend, trendColorClass } from '@/lib/stats/trend';
import { winPercentageFromRecords } from '@/lib/stats/winRate';
import { buildMatchImpacts } from '@/lib/stats/matchImpact';
import { longestWinStreak } from '@/lib/stats/winStreak';
import { winsVsHigherRated } from '@/lib/stats/winsVsHigherRated';
import { computeAchievements, type AchievementInputs } from '@/lib/stats/achievements';
import { computePointsLeaderboard, type PointsTournament } from '@/lib/stats/points';
import { monthDateRange } from '@/lib/stats/monthRange';
import { computeTournamentChampionPersonIds } from '@/lib/tournament/champion';
import type { RawMatch, RawTeam, TournamentWon } from '@/lib/stats/types';
import { cardClass, headingClass, pillClass } from '@/app/components/ui';
import PersonAvatar from '@/app/components/PersonAvatar';
import AchievementsGrid from '@/app/components/AchievementsGrid';
import { fetchAllByIds } from '@/lib/supabase/fetchAll';

const MENTOR_GAP = 15; // percentage points a partner's overall win% must trail yours by to count as "carrying" them

// Link preview when a player's page is shared on WhatsApp.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: p } = await supabase.from('people').select('name, nickname').eq('id', id).single();
  if (!p) return { title: 'Player not found · PickleRally DXB' };
  const title = p.nickname ? `${p.name} (${p.nickname})` : p.name;
  const description = 'Player card, win rate, head-to-head records and match history on PickleRally DXB.';
  return {
    title: `${title} · PickleRally DXB`,
    description,
    openGraph: { title, description, type: 'profile', siteName: 'PickleRally DXB', images: ['/logo.png'] },
  };
}

export default async function PublicPersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: person } = await supabase
    .from('people')
    .select('id, name, nickname, organizer_id, photo_url')
    .eq('id', id)
    .single();

  if (!person) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-page-ink-muted">Player not found.</p>
      </main>
    );
  }

  // Everything below only depends on the person/organizer, so fetch it in one
  // parallel batch instead of one round trip after another.
  const [{ data: tournaments }, { data: allPeople }, { data: potmRows }] = await Promise.all([
    supabase
      .from('tournaments')
      .select('id, name, date, format, timeslot, completed_at, venues(name)')
      .eq('organizer_id', person.organizer_id),
    // Ordered by signup so the same rows also give this person's signup rank below.
    supabase
      .from('people')
      .select('id, name')
      .eq('organizer_id', person.organizer_id)
      .order('created_at', { ascending: true }),
    supabase
      .from('player_of_the_month')
      .select('id')
      .eq('person_id', person.id)
      .limit(1),
  ]);

  const tournamentIds = (tournaments ?? []).map((t) => t.id);
  const tournamentDateById = new Map((tournaments ?? []).map((t) => [t.id, t.date]));
  const tournamentById = new Map((tournaments ?? []).map((t) => [t.id, t]));
  const venueNameByTournamentId = new Map(
    (tournaments ?? []).map((t) => {
      const venue = t.venues as { name: string } | { name: string }[] | null;
      const name = Array.isArray(venue)
        ? (venue[0]?.name ?? 'Pickleturf')
        : (venue?.name ?? 'Pickleturf');
      return [t.id, name];
    })
  );

  const [{ data: players }, { data: teamsRaw }, { data: matchesRaw }] = tournamentIds.length
    ? await Promise.all([
        fetchAllByIds(tournamentIds, (ids, from, to) =>
          supabase.from('players').select('id, tournament_id, person_id').in('tournament_id', ids).order('id').range(from, to)
        ),
        fetchAllByIds(tournamentIds, (ids, from, to) =>
          supabase.from('teams').select('id, tournament_id, player_1_id, player_2_id').in('tournament_id', ids).order('id').range(from, to)
        ),
        fetchAllByIds(tournamentIds, (ids, from, to) =>
          supabase.from('matches').select('tournament_id, stage, round, court, team_a_id, team_b_id, score_a, score_b, status').in('tournament_id', ids).order('id').range(from, to)
        ),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const personIdByPlayerId = new Map(
    (players ?? []).map((p) => [p.id, p.person_id as string | null])
  );
  const personNameById = new Map<string, string>();
  for (const p of allPeople ?? []) {
    personNameById.set(p.id, p.name);
  }

  const teams: RawTeam[] = (teamsRaw ?? [])
    .map((t) => ({
      id: t.id,
      tournamentId: t.tournament_id,
      player1PersonId: personIdByPlayerId.get(t.player_1_id) ?? '',
      player2PersonId: personIdByPlayerId.get(t.player_2_id) ?? '',
    }))
    .filter((t) => t.player1PersonId && t.player2PersonId);

  const completeMatches: RawMatch[] = (matchesRaw ?? [])
    .filter((m) => m.team_b_id !== null && m.status === 'complete')
    .map((m) => ({
      tournamentId: m.tournament_id,
      tournamentDate: tournamentDateById.get(m.tournament_id) ?? '',
      round: m.round,
      stage: m.stage,
      venueName: venueNameByTournamentId.get(m.tournament_id) ?? '',
      teamAId: m.team_a_id!,
      teamBId: m.team_b_id!,
      scoreA: m.score_a ?? 0,
      scoreB: m.score_b ?? 0,
      status: 'complete' as const,
    }));

  const records = buildPersonMatchRecords(person.id, completeMatches, teams);

  // Overall win rate for every person this organizer has ever seen -- needed for the
  // match-impact badges below (upset win / tough loss vs a higher-rated opponent),
  // same convention as winsVsHigherRated elsewhere.
  const winPercentageByPersonId = new Map(
    (allPeople ?? []).map((p) => [
      p.id,
      winPercentageFromRecords(buildPersonMatchRecords(p.id, completeMatches, teams)),
    ])
  );

  // Uses the same champion-detection rules as the tournaments list and locations
  // leaderboard (final-match winner when a final exists, individual/ladder standings
  // for individual-pairing formats, only once completed) — see
  // computeTournamentChampionPersonIds. The previous logic here skipped individual
  // formats (Popcorn, Gauntlet, Claim the Throne, Up and Down the River) entirely,
  // so a player who actually won one of those got 0 credit toward "Leagues won."
  const tournamentsWon: TournamentWon[] = [];
  for (const tournamentId of tournamentIds) {
    const tournament = tournamentById.get(tournamentId);
    if (!tournament) continue;

    const tournamentTeams = teams
      .filter((t) => t.tournamentId === tournamentId)
      .map((t) => ({ id: t.id, person1Id: t.player1PersonId, person2Id: t.player2PersonId }));
    const tournamentMatches = (matchesRaw ?? []).filter((m) => m.tournament_id === tournamentId);

    const championPersonIds = computeTournamentChampionPersonIds({
      format: tournament.format,
      completedAt: tournament.completed_at,
      matches: tournamentMatches,
      teams: tournamentTeams,
    });

    if (championPersonIds?.includes(person.id)) {
      tournamentsWon.push({
        tournamentId,
        date: tournamentDateById.get(tournamentId) ?? '',
      });
    }
  }

  const stats = computePersonStats(records, tournamentsWon);
  const skill = computeSkillRatings(completeMatches, teams).get(person.id);
  const nameFor = (personId: string) => personNameById.get(personId) ?? 'Unknown';
  const matchImpacts = buildMatchImpacts(stats.matchHistory, stats.winPercentage ?? 0, winPercentageByPersonId);

  // --- Achievement inputs that need data beyond this person's own match/tournament
  // rows (every tournament's format/venue/timeslot, the organizer's full people list,
  // every past month's points leaderboard, the real Player of the Month record) ---

  const myTeamIds = new Set(
    teams.filter((t) => t.player1PersonId === person.id || t.player2PersonId === person.id).map((t) => t.id)
  );
  const reachedFinalCount = (matchesRaw ?? []).filter(
    (m) =>
      m.status === 'complete' &&
      m.stage === 'final' &&
      (myTeamIds.has(m.team_a_id ?? '') || myTeamIds.has(m.team_b_id ?? ''))
  ).length;

  const wonFormats = new Set(
    tournamentsWon
      .map((t) => tournamentById.get(t.tournamentId)?.format)
      .filter((f): f is string => Boolean(f))
  );
  const playedFormats = new Set(
    Array.from(new Set(records.map((r) => r.tournamentId)))
      .map((tid) => tournamentById.get(tid)?.format)
      .filter((f): f is string => Boolean(f))
  );
  const wonVenues = new Set(
    tournamentsWon
      .map((t) => venueNameByTournamentId.get(t.tournamentId))
      .filter((v): v is string => Boolean(v))
  );
  const eveningMatches = records.filter((r) => tournamentById.get(r.tournamentId)?.timeslot === 'evening').length;
  const morningMatches = records.filter((r) => tournamentById.get(r.tournamentId)?.timeslot === 'morning').length;

  const wonWithLowerRatedPartner = records.some((r) => {
    if (!r.won || stats.winPercentage === null) return false;
    const partnerPercentage = winPercentageByPersonId.get(r.partnerId);
    return partnerPercentage !== null && partnerPercentage !== undefined && partnerPercentage < stats.winPercentage - MENTOR_GAP;
  });

  const signupRankIndex = (allPeople ?? []).findIndex((p) => p.id === person.id);
  const signupRank = signupRankIndex === -1 ? null : signupRankIndex + 1;

  const wasEverPlayerOfTheMonth = (potmRows ?? []).length > 0;

  // Total Points (lib/stats/points.ts) is scoped to Custom League/League + Playoffs and
  // dated from 2026-09-01 -- computePointsLeaderboard already enforces both, so this
  // reuses the exact same eligibility rules the Locations leaderboard shows, not a
  // parallel reimplementation.
  const pointsTournaments: PointsTournament[] = tournamentIds.map((tid) => {
    const t = tournamentById.get(tid)!;
    return {
      id: tid,
      date: t.date,
      format: t.format,
      completedAt: t.completed_at,
      matches: (matchesRaw ?? []).filter((m) => m.tournament_id === tid),
      teams: teams
        .filter((tm) => tm.tournamentId === tid)
        .map((tm) => ({ id: tm.id, person1Id: tm.player1PersonId, person2Id: tm.player2PersonId })),
    };
  });
  const lifetimePoints = computePointsLeaderboard({
    matches: completeMatches,
    teams,
    tournaments: pointsTournaments,
    range: { start: '2026-01-01', endExclusive: '9999-01-01' },
  });
  const totalPoints = lifetimePoints.find((e) => e.personId === person.id)?.totalPoints ?? 0;

  let wasEverMonthlyPointsLeader = false;
  for (const period of stats.monthly.map((m) => m.period)) {
    const [y, mo] = period.split('-').map(Number);
    const monthEntries = computePointsLeaderboard({
      matches: completeMatches,
      teams,
      tournaments: pointsTournaments,
      range: monthDateRange(y, mo),
    });
    if (monthEntries[0]?.personId === person.id) {
      wasEverMonthlyPointsLeader = true;
      break;
    }
  }

  const achievementInputs: AchievementInputs = {
    matchHistory: stats.matchHistory,
    weekly: stats.weekly,
    monthly: stats.monthly,
    yearly: stats.yearly,
    tournamentsWon,
    matchesByLocation: stats.matchesByLocation,
    toughestOpponent: stats.toughestOpponent,
    bestPartner: stats.bestPartner,
    winPercentage: stats.winPercentage,
    winsVsHigherRated: winsVsHigherRated(stats.matchHistory, stats.winPercentage ?? 0, winPercentageByPersonId),
    longestWinStreak: longestWinStreak(stats.matchHistory),
    totalPoints,
    wonFormats,
    playedFormats,
    wonVenues,
    reachedFinalCount,
    eveningMatches,
    morningMatches,
    signupRank,
    wasEverPlayerOfTheMonth,
    wasEverMonthlyPointsLeader,
    wonWithLowerRatedPartner,
  };
  const achievements = computeAchievements(achievementInputs);

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const thisMonthFull = stats.monthly.find((m) => m.period === currentMonthKey) ?? null;
  const thisMonth = thisMonthFull ?? {
    gamesWon: 0,
    gamesLost: 0,
    tournamentsWon: 0,
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="relative overflow-hidden bg-surface border-b border-line text-ink">
        <div
          aria-hidden
          className="absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-25 blur-2xl"
          style={{ background: 'radial-gradient(circle at 35% 35%, #d4ff3a, transparent 70%)' }}
        />
        <div className="relative max-w-2xl mx-auto px-4 py-6 text-center">
          <Image src="/logo.png" alt="PickleRally DXB" width={40} height={40} className="mx-auto mb-2 rounded-full object-cover" />
          {person.photo_url && (
            <div className="flex justify-center mb-2">
              <PersonAvatar photoUrl={person.photo_url} name={person.name} size={64} />
            </div>
          )}
          <h1 className={`text-2xl ${headingClass}`}>
            {person.nickname ? `${person.name} (${person.nickname})` : person.name}
          </h1>
          <p className="text-ink-muted text-sm mt-1 font-medium">
            {stats.lastPlayedDate ? `Last played: ${stats.lastPlayedDate}` : 'No matches played yet'}
          </p>
          <p className="text-ink-muted text-sm font-medium">
            {stats.winPercentage !== null ? (
              <>
                Win rate: {stats.winPercentage}%
                {skill && (
                  <>
                    {' '}· Skill {skillScore(skill.elo).toFixed(2)}{' '}
                    <span className="text-gold-highlight">{renderStars(skillStars(skill.elo))}</span>
                    {isProvisional(skill) && <span className="text-xs"> (provisional)</span>}
                  </>
                )}
              </>
            ) : (
              'No matches played yet'
            )}
          </p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">This Month</h2>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-2xl bg-surface-2 border border-line text-ink p-4 flex flex-col justify-between">
              <span className="text-[11px] font-bold text-ink-muted uppercase tracking-[0.12em]">
                Win rate
              </span>
              <div>
                <div className="text-4xl font-black">
                  {thisMonthFull?.winPercentage != null ? `${thisMonthFull.winPercentage}%` : '—'}
                </div>
                <div className="text-xs text-ink-muted mt-1">
                  {thisMonth.gamesWon}W – {thisMonth.gamesLost}L
                  {thisMonthFull?.trend && thisMonthFull.trendPointsChange !== null && (
                    <span className={`ml-2 ${trendColorClass(thisMonthFull.trend)}`}>
                      {renderTrend(thisMonthFull.trend, thisMonthFull.trendPointsChange)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex-1 rounded-2xl bg-surface-2 p-3 flex flex-col items-center justify-center text-center">
                <div className="text-xl font-extrabold text-accent">{thisMonth.gamesWon}</div>
                <div className="text-[11px] text-ink-muted">Games won</div>
              </div>
              <div className="flex-1 rounded-2xl bg-gradient-to-br from-accent/10 to-surface border-2 border-accent/50 p-3 flex flex-col items-center justify-center text-center">
                <div className="text-xl font-extrabold text-warn">
                  {thisMonth.tournamentsWon}
                </div>
                <div className="text-[11px] text-ink-muted">Leagues won</div>
              </div>
            </div>
          </div>
        </div>

        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">Achievements</h2>
          <AchievementsGrid achievements={achievements} />
        </div>

        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">By Location</h2>
          {stats.matchesByLocation.length > 0 ? (
            <ul className="space-y-2 text-sm">
              {stats.matchesByLocation.map((l) => {
                const locationWinPercentage = Math.round((l.wins / l.count) * 100);
                return (
                  <li
                    key={l.location}
                    className="flex items-center justify-between border-b border-line pb-2 last:border-0"
                  >
                    <span className="font-semibold text-ink">{l.location}</span>
                    <span className="text-right">
                      <span className="font-bold text-accent">
                        {l.count} match{l.count === 1 ? '' : 'es'}
                      </span>
                      <span className="block text-xs text-ink-muted">
                        {locationWinPercentage}% won
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted text-sm">No matches played yet.</p>
          )}
        </div>

        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">Win Rate Trend</h2>

          <h3 className="text-sm font-bold text-ink mb-2">Weekly</h3>
          {stats.weekly.length > 0 ? (
            <ul className="space-y-1 text-sm mb-4">
              {stats.weekly.slice(0, 4).map((p) => (
                <li key={p.period} className="flex items-center justify-between">
                  <span className="text-ink-muted">{p.period}</span>
                  <span>
                    <span className="font-semibold text-ink">
                      {p.winPercentage !== null ? `${p.winPercentage}%` : 'No matches'}
                    </span>{' '}
                    <span className={`text-xs font-semibold ${trendColorClass(p.trend)}`}>
                      {renderTrend(p.trend, p.trendPointsChange)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted text-sm mb-4">No matches played yet.</p>
          )}

          <h3 className="text-sm font-bold text-ink mb-2">Monthly</h3>
          {stats.monthly.length > 0 ? (
            <ul className="space-y-1 text-sm mb-4">
              {stats.monthly.slice(0, 6).map((p) => (
                <li key={p.period} className="flex items-center justify-between">
                  <span className="text-ink-muted">{p.period}</span>
                  <span>
                    <span className="font-semibold text-ink">
                      {p.winPercentage !== null ? `${p.winPercentage}%` : 'No matches'}
                    </span>{' '}
                    <span className={`text-xs font-semibold ${trendColorClass(p.trend)}`}>
                      {renderTrend(p.trend, p.trendPointsChange)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted text-sm mb-4">No matches played yet.</p>
          )}

          <h3 className="text-sm font-bold text-ink mb-2">Yearly</h3>
          {stats.yearly.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {stats.yearly.map((p) => (
                <li key={p.period} className="flex items-center justify-between">
                  <span className="text-ink-muted">{p.period}</span>
                  <span>
                    <span className="font-semibold text-ink">
                      {p.winPercentage !== null ? `${p.winPercentage}%` : 'No matches'}
                    </span>{' '}
                    <span className={`text-xs font-semibold ${trendColorClass(p.trend)}`}>
                      {renderTrend(p.trend, p.trendPointsChange)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted text-sm">No matches played yet.</p>
          )}
        </div>

        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">Head-to-Head</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-surface-2 p-3.5">
              <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-accent">Best partner</div>
              {stats.bestPartner ? (
                <>
                  <div className="font-bold text-base text-ink mt-1.5">{nameFor(stats.bestPartner.personId)}</div>
                  <div className="stat-num text-sm text-ink-muted">
                    {stats.bestPartner.wins}–{stats.bestPartner.losses} together
                  </div>
                </>
              ) : (
                <div className="text-sm text-ink-muted mt-1.5">Not enough matches yet</div>
              )}
            </div>
            <div className="rounded-xl border border-line bg-surface-2 p-3.5">
              <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-loss">Toughest rival</div>
              {stats.toughestOpponent ? (
                <>
                  <div className="font-bold text-base text-ink mt-1.5">{nameFor(stats.toughestOpponent.personId)}</div>
                  <div className="stat-num text-sm text-ink-muted">
                    {stats.toughestOpponent.wins}–{stats.toughestOpponent.losses} head to head
                  </div>
                </>
              ) : (
                <div className="text-sm text-ink-muted mt-1.5">Not enough matches yet</div>
              )}
            </div>
          </div>
          <HeadToHeadLists partners={stats.partners} opponents={stats.opponents} nameFor={nameFor} />
        </div>

        <div className={cardClass}>
          <h2 className="text-lg font-bold text-ink mb-3">
            Match History ({stats.matchHistory.length})
          </h2>
          <ul className="space-y-2 text-sm">
            {stats.matchHistory.map((m, i) => {
              const impact = matchImpacts[i];
              return (
                <li
                  key={i}
                  className="flex items-center justify-between border-b border-line pb-2 last:border-0"
                >
                  <span>
                    <span className="text-muted mr-2">{m.tournamentDate}</span>
                    with <span className="font-semibold">{nameFor(m.partnerId)}</span> vs{' '}
                    <span className="font-semibold">
                      {nameFor(m.opponentIds[0])} / {nameFor(m.opponentIds[1])}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="flex items-center gap-2">
                      <span className={`${pillClass} ${m.won ? 'bg-win/10 text-win' : 'bg-loss/10 text-loss'}`}>
                        {m.won ? 'W' : 'L'}
                      </span>
                      <span className={m.won ? 'font-bold text-accent' : 'font-bold text-muted'}>
                        {m.scoreFor}-{m.scoreAgainst}
                      </span>
                    </span>
                    {impact?.kind === 'streak' && (
                      <span className="text-[11px] font-bold text-accent bg-accent/10 rounded-full px-2 py-0.5 whitespace-nowrap">
                        🔥 Streak → {impact.length}
                      </span>
                    )}
                    {impact?.kind === 'upset' && (
                      <span className="text-[11px] font-bold text-warn bg-amber-400/10 rounded-full px-2 py-0.5 whitespace-nowrap">
                        ⚔️ Upset win
                      </span>
                    )}
                    {impact?.kind === 'tough-loss' && (
                      <span className="text-[11px] font-bold text-ink-muted bg-surface-2 rounded-full px-2 py-0.5 whitespace-nowrap">
                        Tough loss
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
            {stats.matchHistory.length === 0 && (
              <li className="text-muted">No completed matches yet.</li>
            )}
          </ul>
        </div>
      </main>
    </div>
  );
}
