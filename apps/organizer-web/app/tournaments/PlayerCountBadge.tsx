'use client';

import { Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { newSignupsSince, rosterSeenCountKey } from '@/lib/signup/newSignupsSince';

export default function PlayerCountBadge({
  tournamentId,
  playerCount,
  hideCount = false,
}: {
  tournamentId: string;
  playerCount: number;
  // When the surrounding layout already shows the player count itself (e.g. the
  // dark tournament card's own PLAYERS stat), this renders just the "+N new"
  // pill -- not a second, redundant count.
  hideCount?: boolean;
}) {
  const [newCount, setNewCount] = useState(0);

  useEffect(() => {
    const seenRaw = localStorage.getItem(rosterSeenCountKey(tournamentId));
    const seenCount = seenRaw ? Number(seenRaw) : 0;
    setNewCount(newSignupsSince(seenCount, playerCount));
  }, [tournamentId, playerCount]);

  return (
    <span className="inline-flex items-center gap-1.5">
      {!hideCount && (
        <span>
          <Users aria-hidden size={14} className="mr-1 inline-block align-[-2px]" />{playerCount} player{playerCount === 1 ? '' : 's'}
        </span>
      )}
      {newCount > 0 && (
        <span className="inline-flex items-center rounded-full bg-accent text-on-accent text-[10px] font-extrabold px-2 py-0.5">
          +{newCount} new
        </span>
      )}
    </span>
  );
}
