// apps/organizer-web/lib/tournament/signupUpdateMessage.ts

// Court capacity rules for doubles league nights, as the organizer runs them:
//   - 4 players fill a court.
//   - A filled set of courts can absorb up to 2 extra players on rotation
//     (8 players = 2 courts full, up to 10 can still play on 2 courts).
//   - Beyond that, the next court only opens once it can be filled
//     (11 players still means 2 courts; 12 opens court 3).
export const PLAYERS_PER_COURT = 4;
export const ROTATION_EXTRAS = 2;

export type CourtStatus = {
  courts: number; // courts that can run right now
  maxOnCurrentCourts: number; // most players the current courts can take with rotation
  neededForNextCourt: number; // more players needed to open the next court
};

export function courtStatus(playerCount: number): CourtStatus {
  const courts = Math.floor(Math.max(0, playerCount) / PLAYERS_PER_COURT);
  return {
    courts,
    maxOnCurrentCourts: courts === 0 ? 0 : courts * PLAYERS_PER_COURT + ROTATION_EXTRAS,
    neededForNextCourt: (courts + 1) * PLAYERS_PER_COURT - playerCount,
  };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function courtStatusLine(playerCount: number): string {
  const { courts, maxOnCurrentCourts, neededForNextCourt } = courtStatus(playerCount);
  const nextCourt = courts + 1;

  if (courts === 0) {
    return `⏳ ${plural(neededForNextCourt, 'more player')} needed to open the first court.`;
  }
  if (courts === 1 && playerCount < 2 * PLAYERS_PER_COURT) {
    return `🎾 1 court is on! ${plural(neededForNextCourt, 'more player')} needed to fill 2 courts.`;
  }

  const full = `✅ ${courts} courts are all full!`;
  if (playerCount === courts * PLAYERS_PER_COURT) {
    return `${full} Maximum ${maxOnCurrentCourts} can play on ${courts} courts. Anything beyond that needs the full ${nextCourt * PLAYERS_PER_COURT} so court ${nextCourt} can be made available.`;
  }
  if (playerCount <= maxOnCurrentCourts) {
    const left = maxOnCurrentCourts - playerCount;
    const room =
      left > 0
        ? `${plural(left, 'spot')} left on rotation (max ${maxOnCurrentCourts}).`
        : `Maximum of ${maxOnCurrentCourts} reached on ${courts} courts.`;
    return `${full} ${room} Court ${nextCourt} opens at ${nextCourt * PLAYERS_PER_COURT} players.`;
  }
  return `${full} ${plural(neededForNextCourt, 'more player')} needed to open court ${nextCourt}.`;
}

export type SignupUpdateParams = {
  tournamentName: string;
  inNames: string[]; // confirmed roster, in sign-up order
  waitlistNames: string[];
  tentativeNames: string[];
  outNames: string[];
  link: string;
};

function nameList(names: string[]): string {
  return names.map((name, i) => `${i + 1}. ${name}`).join('\n');
}

export function buildSignupUpdateMessage(params: SignupUpdateParams): string {
  const { tournamentName, inNames, waitlistNames, tentativeNames, outNames, link } = params;

  const sections: string[] = [`🏓 ${tournamentName} — sign-up update`];

  sections.push(
    inNames.length > 0
      ? `✅ IN (${inNames.length})\n${nameList(inNames)}`
      : `✅ IN (0)\nNo one yet — be the first!`
  );
  if (waitlistNames.length > 0) {
    sections.push(`⏳ WAITING LIST (${waitlistNames.length})\n${nameList(waitlistNames)}`);
  }
  if (tentativeNames.length > 0) {
    sections.push(`🤔 TENTATIVE (${tentativeNames.length})\n${tentativeNames.join(', ')}`);
  }
  if (outNames.length > 0) {
    sections.push(`❌ OUT (${outNames.length})\n${outNames.join(', ')}`);
  }

  sections.push(courtStatusLine(inNames.length));
  sections.push(`👉 Sign up or drop out here: ${link}`);

  return sections.join('\n\n');
}

export type RsvpEntry = { personId: string; status: 'in' | 'out' | 'tentative'; name: string };

// Splits league RSVPs (already in responded_at order) into the groups the update shows.
// 'in' people already on the roster are listed from the players table instead, so only
// 'in' RSVPs without a roster spot (the waiting list) are returned here.
export function groupRsvpNames(rsvps: RsvpEntry[], personIdsOnRoster: Set<string>) {
  const named = rsvps.filter((r) => r.name.trim().length > 0);
  return {
    waitlistNames: named
      .filter((r) => r.status === 'in' && !personIdsOnRoster.has(r.personId))
      .map((r) => r.name),
    tentativeNames: named.filter((r) => r.status === 'tentative').map((r) => r.name),
    outNames: named.filter((r) => r.status === 'out').map((r) => r.name),
  };
}

// A stable fingerprint of who is in/waiting/tentative/out, so the roster page can tell
// whether anything changed since the organizer last sent an update to the group.
export function signupSnapshot(groups: {
  inNames: string[];
  waitlistNames: string[];
  tentativeNames: string[];
  outNames: string[];
}): string {
  return JSON.stringify([
    groups.inNames,
    groups.waitlistNames,
    groups.tentativeNames,
    groups.outNames,
  ]);
}
