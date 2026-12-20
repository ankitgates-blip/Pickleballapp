'use client';

import { Trash2 } from 'lucide-react';
import { useTransition } from 'react';

export default function DeletePersonButton({
  personName,
  deleteAction,
}: {
  personName: string;
  deleteAction: () => Promise<void>;
}) {
  const [isPending, startTransition] = useTransition();

  const handleClick = () => {
    const confirmed = confirm(
      `Delete "${personName}" completely? This removes them from every tournament roster they're in, and permanently deletes any teams and matches they were part of — which may also remove match data for their partners and opponents in those matches. This cannot be undone.`
    );
    if (!confirmed) return;
    startTransition(() => {
      deleteAction();
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="text-sm font-bold text-rose-300 hover:text-rose-300 disabled:opacity-50"
    >
      {isPending ? 'Deleting…' : <><Trash2 aria-hidden size={16} className="mr-2 shrink-0" />Delete Player Completely</>}
    </button>
  );
}
