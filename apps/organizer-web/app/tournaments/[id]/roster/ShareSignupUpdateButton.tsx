'use client';

import { useState } from 'react';
import { outlineButtonClass } from '@/app/components/ui';
import { shareOrCopyText } from '@/lib/share/shareText';
import { buildSignupUpdateMessage } from '@/lib/tournament/signupUpdateMessage';

type ShareSignupUpdateButtonProps = {
  tournamentId: string;
  tournamentName: string;
  inNames: string[];
  waitlistNames: string[];
  tentativeNames: string[];
  outNames: string[];
};

export default function ShareSignupUpdateButton({
  tournamentId,
  tournamentName,
  inNames,
  waitlistNames,
  tentativeNames,
  outNames,
}: ShareSignupUpdateButtonProps) {
  const [status, setStatus] = useState<'idle' | 'sharing' | 'copied' | 'error'>('idle');

  const handleClick = async () => {
    setStatus('sharing');
    try {
      const text = buildSignupUpdateMessage({
        tournamentName,
        inNames,
        waitlistNames,
        tentativeNames,
        outNames,
        link: `${window.location.origin}/t/${tournamentId}`,
      });
      const result = await shareOrCopyText(text, tournamentName);
      setStatus(result === 'copied' ? 'copied' : 'idle');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={status === 'sharing'}
      className={`${outlineButtonClass} disabled:opacity-50`}
    >
      {status === 'sharing'
        ? 'Sharing…'
        : status === 'copied'
          ? '✓ Copied'
          : status === 'error'
            ? 'Try again'
            : 'Share Signup Update'}
    </button>
  );
}
