'use client';

import { useState } from 'react';
import { inputClass } from '@/app/components/ui';
import { TOURNAMENT_FORMATS, formatLabel } from '@/lib/tournament/formats';
import { recommendFormat, type PlayStyle } from '@/lib/tournament/formatRecommender';

export default function FormatFields() {
  const [format, setFormat] = useState('round_robin');
  const [players, setPlayers] = useState('8');
  const [courts, setCourts] = useState('2');
  const [style, setStyle] = useState<PlayStyle>('social');
  const advice = recommendFormat(Number(players), Number(courts), style);

  return (
    <>
      <div>
        <label className="block text-sm font-semibold text-ink mb-1">Format</label>
        <select
          name="format"
          required
          value={format}
          onChange={(e) => setFormat(e.target.value)}
          className={inputClass}
        >
          {TOURNAMENT_FORMATS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <details className="mt-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
          <summary className="cursor-pointer min-h-11 flex items-center text-sm font-semibold text-accent">
            Not sure which format? Get a suggestion
          </summary>
          <div className="mt-2 space-y-3 pb-1">
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-ink-muted">
                Players expected
                <input type="number" min={4} value={players} onChange={(e) => setPlayers(e.target.value)} inputMode="numeric" className={`${inputClass} mt-1`} />
              </label>
              <label className="text-xs font-semibold text-ink-muted">
                Courts booked
                <input type="number" min={1} value={courts} onChange={(e) => setCourts(e.target.value)} inputMode="numeric" className={`${inputClass} mt-1`} />
              </label>
            </div>
            <div className="flex gap-2" role="radiogroup" aria-label="What kind of night is it?">
              {(['social', 'competitive'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={style === s}
                  onClick={() => setStyle(s)}
                  className={`min-h-11 flex-1 rounded-xl border px-3 text-sm font-bold ${
                    style === s ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {s === 'social' ? 'Mix partners' : 'Fixed teams'}
                </button>
              ))}
            </div>
            {advice ? (
              <div className="text-sm text-ink" aria-live="polite">
                <p className="font-bold">Try {formatLabel(advice.format)}</p>
                <p className="text-ink-muted">{advice.reason}</p>
                <p className="text-ink-muted">{advice.courtNote}</p>
                {format !== advice.format && (
                  <button type="button" onClick={() => setFormat(advice.format)} className="mt-2 min-h-11 font-bold text-accent underline">
                    Use {formatLabel(advice.format)}
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">Enter at least 4 players and 1 court.</p>
            )}
          </div>
        </details>
      </div>
      {format === 'popcorn' && (
        <div>
          <label className="block text-sm font-semibold text-ink mb-1">
            Number of rounds (Popcorn only)
          </label>
          <input name="popcornRounds" type="number" defaultValue={5} min={1} className={inputClass} />
        </div>
      )}
      {format === 'gauntlet' && (
        <div>
          <label className="block text-sm font-semibold text-ink mb-1">
            Number of rounds (Gauntlet only)
          </label>
          <input name="gauntletRounds" type="number" defaultValue={5} min={1} className={inputClass} />
        </div>
      )}
      {format === 'claim_the_throne' && (
        <div>
          <label className="block text-sm font-semibold text-ink mb-1">
            Number of rounds (Claim the Throne only)
          </label>
          <input name="claimTheThroneRounds" type="number" defaultValue={5} min={1} className={inputClass} />
        </div>
      )}
      {format === 'up_and_down_the_river' && (
        <div>
          <label className="block text-sm font-semibold text-ink mb-1">
            Number of rounds (Up and Down the River only)
          </label>
          <input name="upAndDownRiverRounds" type="number" defaultValue={5} min={1} className={inputClass} />
        </div>
      )}
      {format === 'custom' && (
        <div>
          <label className="block text-sm font-semibold text-ink mb-1">
            Number of rounds (Custom League only)
          </label>
          <input name="customRounds" type="number" defaultValue={5} min={1} className={inputClass} />
        </div>
      )}
    </>
  );
}
