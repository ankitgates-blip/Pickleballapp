// Illustrated page header: a kicker with a live dot, the page title, an optional
// subtitle and slot for extra content (stat tiles), and an animated illustration on
// the right. Replaces the bare h1 at the top of the main tabs.
export default function PageHero({
  kicker,
  title,
  subtitle,
  art,
  wideArt = false,
  children,
}: {
  kicker?: string;
  title: string;
  subtitle?: React.ReactNode;
  art?: React.ReactNode;
  /** Landscape art (the court) gets a wider, taller box. */
  wideArt?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section className="nc-rise nc-sweep relative mb-6 rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--nc-accent), transparent 70%)' }}
      />
      <div className="relative z-10 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {kicker && (
            <div className="mb-1.5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
              <span className="nc-live-dot" aria-hidden />
              {kicker}
            </div>
          )}
          <h1 className="font-heading font-extrabold text-3xl sm:text-4xl leading-none text-ink">{title}</h1>
          {subtitle && <div className="mt-2 text-sm text-ink-muted max-w-md">{subtitle}</div>}
        </div>
        {art && (
          <div className={`shrink-0 -my-2 ${wideArt ? 'h-28 w-40 sm:h-36 sm:w-56 -mr-3' : 'h-24 w-28 sm:h-32 sm:w-40 -mr-1'}`}>
            {art}
          </div>
        )}
      </div>
      {children && <div className="relative z-10 mt-4">{children}</div>}
    </section>
  );
}

/** Scoreboard-style stat tile for a PageHero's stat row. */
export function HeroStat({ label, value, highlight = false }: { label: string; value: number | string; highlight?: boolean }) {
  return (
    <div
      className={`rounded-2xl border px-3 py-2.5 ${
        highlight ? 'border-accent/60 bg-accent/10' : 'border-line bg-surface-2'
      }`}
    >
      <div className={`score-num text-3xl ${highlight ? 'text-accent' : 'text-ink'}`}>{value}</div>
      <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">{label}</div>
    </div>
  );
}
