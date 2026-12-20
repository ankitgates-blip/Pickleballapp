import type { HeadToHeadRecord } from '@/lib/stats/types';

// Full record with every partner and against every opponent, folded away under the
// Best partner / Toughest rival summary so the profile stays short by default.
function RecordList({
  title,
  records,
  nameFor,
  suffix,
}: {
  title: string;
  records: HeadToHeadRecord[];
  nameFor: (personId: string) => string;
  suffix: string;
}) {
  if (records.length === 0) return null;
  return (
    <details className="mt-3 rounded-xl border border-line bg-surface-2">
      <summary className="cursor-pointer select-none px-3.5 py-2.5 text-sm font-semibold text-ink">
        {title} <span className="text-ink-muted font-normal">({records.length})</span>
      </summary>
      <ul className="divide-y divide-line border-t border-line">
        {records.map((r) => {
          const total = r.wins + r.losses;
          const pct = Math.round((r.wins / total) * 100);
          return (
            <li key={r.personId} className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
              <span className="truncate text-ink">{nameFor(r.personId)}</span>
              <span className="stat-num shrink-0 text-ink-muted">
                <span className="font-semibold text-win">{r.wins}</span>–
                <span className="font-semibold text-loss">{r.losses}</span> {suffix}
                <span className="ml-2 inline-block w-10 text-right font-semibold text-ink">{pct}%</span>
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

export default function HeadToHeadLists({
  partners,
  opponents,
  nameFor,
}: {
  partners: HeadToHeadRecord[];
  opponents: HeadToHeadRecord[];
  nameFor: (personId: string) => string;
}) {
  return (
    <>
      <RecordList title="Record with every partner" records={partners} nameFor={nameFor} suffix="together" />
      <RecordList title="Record against every opponent" records={opponents} nameFor={nameFor} suffix="vs" />
    </>
  );
}
