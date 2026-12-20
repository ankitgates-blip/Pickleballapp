'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { shareOrCopyText } from '@/lib/share/shareText';

// Each owner's private bidding link. Whoever has the link can bid for that team, so
// it's sent to the owner alone (WhatsApp share sheet or copied), never shown publicly.
export default function OwnerBidLinks({
  leagueId,
  leagueName,
  links,
}: {
  leagueId: string;
  leagueName: string;
  links: { ownerId: string; teamName: string; ownerName: string; token: string }[];
}) {
  const [copiedFor, setCopiedFor] = useState<string | null>(null);

  async function share(link: (typeof links)[number]) {
    const url = `${window.location.origin}/a/${leagueId}/bid/${link.token}`;
    const text = `🔨 ${leagueName}: your private bidding link for ${link.teamName}. Don't share it, anyone with it can bid for your team.\n${url}`;
    const result = await shareOrCopyText(text, `${link.teamName} bidding link`);
    if (result === 'copied') {
      setCopiedFor(link.ownerId);
      setTimeout(() => setCopiedFor(null), 2000);
    }
  }

  return (
    <ul className="space-y-2">
      {links.map((link) => (
        <li key={link.ownerId} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 border border-line px-3 py-2">
          <span className="text-sm text-ink min-w-0 truncate">
            <span className="font-bold">{link.teamName}</span>
            <span className="text-ink-muted"> · {link.ownerName}</span>
          </span>
          <button
            type="button"
            onClick={() => share(link)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:text-accent-hover shrink-0"
          >
            <Share2 aria-hidden size={14} />
            {copiedFor === link.ownerId ? 'Copied' : 'Send link'}
          </button>
        </li>
      ))}
    </ul>
  );
}
