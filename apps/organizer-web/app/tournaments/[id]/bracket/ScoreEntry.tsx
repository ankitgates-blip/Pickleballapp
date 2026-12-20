'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Minus, Plus, Undo2 } from 'lucide-react';
import { inputClass, primaryButtonClass } from '@/app/components/ui';

// Seconds a tapped score waits before it's sent, so a mis-tap can be undone
// before standings and later rounds are worked out from it.
const UNDO_SECONDS = 5;
// inputClass is full width; the score box needs to stay narrow beside the team name.
const scoreInputClass = inputClass.replace('w-full ', '');
const QUICK_SCORES: Array<[number, number]> = [
  [11, 9],
  [11, 7],
  [11, 5],
  [9, 11],
  [7, 11],
  [5, 11],
];

type Props = {
  action: (formData: FormData) => Promise<void>;
  initialA: number | null;
  initialB: number | null;
  teamAName: string;
  teamBName: string;
};

export default function ScoreEntry({ action, initialA, initialB, teamAName, teamBName }: Props) {
  const [scoreA, setScoreA] = useState(initialA === null ? '' : String(initialA));
  const [scoreB, setScoreB] = useState(initialB === null ? '' : String(initialB));
  const [countdown, setCountdown] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (countdown === null) return;
    // The save is sent from the timer itself, never from the effect body, so a
    // re-run of this effect can't send it twice.
    const timer = setTimeout(() => {
      if (countdown > 1) {
        setCountdown(countdown - 1);
        return;
      }
      setCountdown(null);
      const formData = new FormData(formRef.current!);
      startTransition(async () => {
        await action(formData);
        setSaved(true);
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown, action]);

  const step = (value: string, set: (v: string) => void, delta: number) => {
    const next = Math.max(0, (Number(value) || 0) + delta);
    set(String(next));
    setSaved(false);
  };

  const waiting = countdown !== null;
  const ready = scoreA !== '' && scoreB !== '';

  const row = (name: string, field: 'scoreA' | 'scoreB', value: string, set: (v: string) => void) => (
    <div className="flex items-center gap-2">
      <span className="flex-1 min-w-0 truncate text-sm font-semibold text-ink">{name}</span>
      <button
        type="button"
        onClick={() => step(value, set, -1)}
        disabled={waiting || pending}
        aria-label={`One point less for ${name}`}
        className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl border border-line bg-surface text-ink disabled:opacity-40"
      >
        <Minus aria-hidden size={18} />
      </button>
      <input
        name={field}
        type="number"
        min={0}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          setSaved(false);
        }}
        required
        inputMode="numeric"
        aria-label={`${name} score`}
        readOnly={waiting || pending}
        className={`${scoreInputClass} w-16 min-h-[56px] text-2xl text-center`}
      />
      <button
        type="button"
        onClick={() => step(value, set, 1)}
        disabled={waiting || pending}
        aria-label={`One point more for ${name}`}
        className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl border border-line bg-surface text-ink disabled:opacity-40"
      >
        <Plus aria-hidden size={18} />
      </button>
    </div>
  );

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !waiting && !pending) setCountdown(UNDO_SECONDS);
      }}
      className="mt-2 pl-1 space-y-2"
    >
      {row(teamAName, 'scoreA', scoreA, setScoreA)}
      {row(teamBName, 'scoreB', scoreB, setScoreB)}

      <div className="flex flex-wrap gap-1.5" aria-label="Common scores">
        {QUICK_SCORES.map(([a, b]) => (
          <button
            key={`${a}-${b}`}
            type="button"
            disabled={waiting || pending}
            onClick={() => {
              setScoreA(String(a));
              setScoreB(String(b));
              setSaved(false);
            }}
            className={`stat-num min-h-11 px-3 rounded-full border text-sm font-bold disabled:opacity-40 ${
              scoreA === String(a) && scoreB === String(b)
                ? 'border-accent bg-accent text-on-accent'
                : 'border-line bg-surface text-ink'
            }`}
          >
            {a}–{b}
          </button>
        ))}
      </div>

      {waiting ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-accent px-3 py-2" role="status">
          <span className="text-sm font-semibold text-ink">
            Saving {scoreA}–{scoreB} in {countdown}s
          </span>
          <button
            type="button"
            onClick={() => setCountdown(null)}
            className="min-h-11 inline-flex items-center gap-1.5 px-3 rounded-xl font-bold text-accent"
          >
            <Undo2 aria-hidden size={16} />
            Undo
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <button type="submit" disabled={!ready || pending} className={primaryButtonClass}>
            {pending ? 'Saving…' : 'Save score'}
          </button>
          {saved && !pending && <span className="text-xs font-semibold text-accent">✓ Saved</span>}
        </div>
      )}
    </form>
  );
}
