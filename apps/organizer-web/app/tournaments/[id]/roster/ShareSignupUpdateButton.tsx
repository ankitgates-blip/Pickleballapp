'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { outlineButtonClass } from '@/app/components/ui';
import { openWhatsAppShare } from '@/lib/share/whatsapp';
import { buildSignupUpdateMessage, signupSnapshot } from '@/lib/tournament/signupUpdateMessage';

type ShareSignupUpdateButtonProps = {
  tournamentId: string;
  tournamentName: string;
  inNames: string[];
  waitlistNames: string[];
  tentativeNames: string[];
  outNames: string[];
};

const storageKey = (tournamentId: string) => `signupUpdateSent:${tournamentId}`;
const SENT_EVENT = 'signup-update-sent';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(SENT_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SENT_EVENT, onChange);
  };
}

function readSent(tournamentId: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(tournamentId));
  } catch {
    return null;
  }
}

export default function ShareSignupUpdateButton({
  tournamentId,
  tournamentName,
  inNames,
  waitlistNames,
  tentativeNames,
  outNames,
}: ShareSignupUpdateButtonProps) {
  const snapshot = useMemo(
    () => signupSnapshot({ inNames, waitlistNames, tentativeNames, outNames }),
    [inNames, waitlistNames, tentativeNames, outNames]
  );
  // What THIS device last sent for this league (localStorage). On the server there is no
  // record, so it reports "nothing new" there and the badge appears after hydration.
  const lastSent = useSyncExternalStore(
    subscribe,
    () => readSent(tournamentId),
    () => snapshot
  );
  const hasNewChanges = lastSent !== snapshot;

  const handleClick = () => {
    const text = buildSignupUpdateMessage({
      tournamentName,
      inNames,
      waitlistNames,
      tentativeNames,
      outNames,
      link: `${window.location.origin}/t/${tournamentId}`,
    });
    openWhatsAppShare(text);
    try {
      window.localStorage.setItem(storageKey(tournamentId), snapshot);
    } catch {
      // Private mode / storage disabled: the share still works, the flag just won't clear.
    }
    window.dispatchEvent(new Event(SENT_EVENT));
  };

  return (
    <button type="button" onClick={handleClick} className={`${outlineButtonClass} relative`}>
      Send Signup Update to WhatsApp
      {hasNewChanges && (
        <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-on-accent">
          New changes
        </span>
      )}
    </button>
  );
}
