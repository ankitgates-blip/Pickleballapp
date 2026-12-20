import { inputClass } from '@/app/components/ui';

// Shared by the "new auction league" form and the setup page's rules card.
export default function AuctionRulesFields({
  defaults,
  disabled = false,
}: {
  defaults?: { name: string; kitty: number; currency: string; minSquad: number; maxSquad: number; bidIncrement: number };
  disabled?: boolean;
}) {
  const labelClass = 'block text-xs font-bold uppercase tracking-wide text-ink-muted mb-1.5';
  return (
    <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2">
        <span className={labelClass}>League name</span>
        <input name="name" required defaultValue={defaults?.name} placeholder="Pickle Premier League" className={inputClass} />
      </label>
      <label>
        <span className={labelClass}>Kitty per owner</span>
        <input name="kitty" type="number" inputMode="numeric" min={1} step={1} required defaultValue={defaults?.kitty ?? 1000} className={inputClass} />
      </label>
      <label>
        <span className={labelClass}>Money label</span>
        <input name="currency" maxLength={8} defaultValue={defaults?.currency ?? 'pts'} placeholder="pts, AED…" className={inputClass} />
      </label>
      <label>
        <span className={labelClass}>Min players per team</span>
        <input name="minSquad" type="number" inputMode="numeric" min={1} step={1} required defaultValue={defaults?.minSquad ?? 4} className={inputClass} />
      </label>
      <label>
        <span className={labelClass}>Max players per team</span>
        <input name="maxSquad" type="number" inputMode="numeric" min={1} step={1} required defaultValue={defaults?.maxSquad ?? 6} className={inputClass} />
      </label>
      <label className="sm:col-span-2">
        <span className={labelClass}>Bid step</span>
        <input name="bidIncrement" type="number" inputMode="numeric" min={1} step={1} required defaultValue={defaults?.bidIncrement ?? 10} className={inputClass} />
        <span className="block text-xs text-ink-muted mt-1">Each one-tap bid raises the price by this much.</span>
      </label>
    </fieldset>
  );
}
