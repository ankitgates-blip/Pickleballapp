'use client';

import { outlineButtonClass } from '@/app/components/ui';
import { openWhatsAppShare } from '@/lib/share/whatsapp';
import { buildLeagueInviteMessage } from '@/lib/tournament/inviteMessage';

type ShareLeagueInviteButtonProps = {
  tournamentId: string;
  tournamentName: string;
  date: string;
  venueName: string;
  timeslotLabel: string;
  format: string;
  venueContactInfo: string | null;
};

export default function ShareLeagueInviteButton({
  tournamentId,
  tournamentName,
  date,
  venueName,
  timeslotLabel,
  format,
  venueContactInfo,
}: ShareLeagueInviteButtonProps) {
  const handleClick = () => {
    const url = `${window.location.origin}/t/${tournamentId}`;
    const text =
      format === 'league_playoffs'
        ? buildLeagueInviteMessage({
            venueName,
            date,
            timeslotLabel,
            contactInfo: venueContactInfo,
            link: url,
          })
        : `🏓 ${tournamentName} — ${date} at ${venueName}, ${timeslotLabel}. Join here: ${url}`;
    openWhatsAppShare(text);
  };

  return (
    <button type="button" onClick={handleClick} className={outlineButtonClass}>
      Send League Invite to WhatsApp
    </button>
  );
}
