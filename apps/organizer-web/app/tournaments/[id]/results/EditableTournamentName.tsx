'use client';

import { useState } from 'react';
import { headingClass } from '@/app/components/ui';

export default function EditableTournamentName({
  tournamentId,
  initialName,
  renameAction,
  canRename,
}: {
  tournamentId: string;
  initialName: string;
  renameAction: (tournamentId: string, formData: FormData) => Promise<{ name: string }>;
  // Owner-only; see docs/superpowers/specs/2026-09-04-guest-access-design.md
  canRename: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(initialName);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (formData: FormData) => {
    setIsSaving(true);
    setError(null);
    try {
      const result = await renameAction(tournamentId, formData);
      setName(result.name);
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename league.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isEditing) {
    if (!canRename) {
      return <h1 className={`mb-1 text-2xl ${headingClass}`}>{name}</h1>;
    }
    return (
      <h1 className="mb-1">
        <button
          type="button"
          onClick={() => {
            setIsEditing(true);
            setError(null);
          }}
          className={`text-2xl ${headingClass} text-left hover:text-gold-bright transition-colors`}
        >
          {name}
        </button>
      </h1>
    );
  }

  return (
    <h1 className="mb-1">
      <form action={handleSubmit}>
        <input
          name="name"
          type="text"
          defaultValue={name}
          autoFocus
          required
          disabled={isSaving}
          onBlur={(e) => {
            if (!isSaving) e.currentTarget.form?.requestSubmit();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsEditing(false);
              setError(null);
            }
          }}
          className="text-2xl font-bold text-page-ink border-b-2 border-gold-bright focus:outline-none bg-transparent w-full"
        />
      </form>
      {error && <p className="text-xs font-semibold text-loss mt-1">{error}</p>}
    </h1>
  );
}
