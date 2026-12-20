import { BallDefs, BallGlyph } from '@/app/components/art/CourtRally';

export default function Loading() {
  return (
    <div className="relative isolate min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
      <div className="nc-atmosphere" aria-hidden />
      <svg viewBox="0 0 80 110" className="h-28 w-20" role="img" aria-label="Loading">
        <defs>
          <BallDefs />
        </defs>
        <ellipse cx="40" cy="100" rx="14" ry="3.5" fill="#000" className="nc-bounce-shadow" />
        <g transform="translate(26 6)">
          <g className="nc-bounce">
            <rect width="28" height="94" fill="transparent" />
            <g transform="translate(14 80)">
              <BallGlyph r={14} />
            </g>
          </g>
        </g>
      </svg>
      <div className="font-heading font-extrabold text-2xl tracking-wide text-ink">
        PICKLE<span className="text-accent">RALLY</span>
      </div>
    </div>
  );
}
