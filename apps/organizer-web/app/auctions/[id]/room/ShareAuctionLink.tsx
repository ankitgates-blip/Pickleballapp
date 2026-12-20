'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { shareOrCopyText } from '@/lib/share/shareText';
import { outlineButtonClass } from '@/app/components/ui';

// Sends owners the public live page so they can follow bids, purses and squads on
// their own phones while the organiser runs the auction.
export default function ShareAuctionLink({ leagueId, leagueName }: { leagueId: string; leagueName: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/a/${leagueId}`;
    const result = await shareOrCopyText(`🔨 ${leagueName} auction: follow the bids live\n${url}`, `${leagueName} auction`);
    if (result === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button type="button" onClick={share} className={`${outlineButtonClass} gap-2 !px-3 !py-2`}>
      <Share2 aria-hidden size={16} />
      {copied ? 'Link copied' : 'Share live link'}
    </button>
  );
}
