'use client';

import { useTransition } from 'react';

export default function CancelTournamentButton({
  tournamentName,
  cancelAction,
  isCompleted = false,
}: {
  tournamentName: string;
  cancelAction: () => Promise<void>;
  isCompleted?: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  const handleClick = () => {
    const confirmed = confirm(
      isCompleted
        ? `Delete "${tournamentName}"? This will permanently delete it and remove these results from every player's profile and rating. This cannot be undone.`
        : `Cancel "${tournamentName}"? This will permanently delete it and all its players, teams, and matches. This cannot be undone.`
    );
    if (!confirmed) return;
    startTransition(() => {
      cancelAction();
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="min-h-11 px-2 text-xs font-bold text-loss hover:opacity-80 disabled:opacity-50"
    >
      {isPending ? 'Cancelling…' : '✕ Cancel'}
    </button>
  );
}
