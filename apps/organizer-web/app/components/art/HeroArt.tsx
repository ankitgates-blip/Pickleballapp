// Decorative, animated SVG illustrations for page heroes. All aria-hidden, all
// driven by CSS classes in globals.css so prefers-reduced-motion freezes them.
import { BallDefs, BallGlyph } from './CourtRally';

function Sparkles({ points }: { points: [number, number, number][] }) {
  return (
    <g fill="var(--nc-accent)">
      {points.map(([cx, cy, r], i) => (
        <path
          key={i}
          className="nc-twinkle"
          style={{ animationDelay: `${i * 0.45}s` }}
          d={`M ${cx} ${cy - r * 2.2} Q ${cx} ${cy} ${cx + r * 2.2} ${cy} Q ${cx} ${cy} ${cx} ${cy + r * 2.2} Q ${cx} ${cy} ${cx - r * 2.2} ${cy} Q ${cx} ${cy} ${cx} ${cy - r * 2.2} Z`}
        />
      ))}
    </g>
  );
}

/** Gold trophy with a sweeping shine, floating, with twinkles. */
export function TrophyArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 140" className={className} aria-hidden fill="none">
      <defs>
        <linearGradient id="nc-trophy-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--nc-gold-highlight)" />
          <stop offset="55%" stopColor="var(--nc-gold-bright)" />
          <stop offset="100%" stopColor="#8a6a12" />
        </linearGradient>
        <radialGradient id="nc-trophy-glow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="var(--nc-gold-bright)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--nc-gold-bright)" stopOpacity="0" />
        </radialGradient>
        <clipPath id="nc-trophy-cup">
          <path d="M 54 26 H 106 V 52 A 26 26 0 0 1 54 52 Z" />
        </clipPath>
      </defs>
      <circle cx="80" cy="62" r="60" fill="url(#nc-trophy-glow)" />
      <g className="nc-float-slow">
        <path d="M 54 32 H 38 A 14 14 0 0 0 56 58" stroke="url(#nc-trophy-gold)" strokeWidth={6} strokeLinecap="round" />
        <path d="M 106 32 H 122 A 14 14 0 0 1 104 58" stroke="url(#nc-trophy-gold)" strokeWidth={6} strokeLinecap="round" />
        <path d="M 54 26 H 106 V 52 A 26 26 0 0 1 54 52 Z" fill="url(#nc-trophy-gold)" />
        <g clipPath="url(#nc-trophy-cup)">
          <rect x="0" y="10" width="14" height="80" fill="#fff" opacity="0.45" transform="skewX(-20)">
            <animate attributeName="x" values="20;140;140" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite" />
          </rect>
        </g>
        <rect x="74" y="78" width="12" height="16" fill="url(#nc-trophy-gold)" />
        <path d="M 60 94 H 100 L 104 110 H 56 Z" fill="url(#nc-trophy-gold)" />
        <rect x="52" y="110" width="56" height="10" rx="3" fill="#3b2f12" />
        <g transform="translate(80 48)">
          <BallDefs />
          <BallGlyph r={9} />
        </g>
      </g>
      <Sparkles points={[[24, 28, 3], [138, 20, 3.5], [142, 92, 2.5], [18, 100, 2.5]]} />
    </svg>
  );
}

/** Three podium bars growing up, with a ball bouncing on the winner's step. */
export function PodiumArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 140" className={className} aria-hidden fill="none">
      <defs>
        <BallDefs />
        <linearGradient id="nc-podium-1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--nc-accent)" />
          <stop offset="100%" stopColor="var(--nc-accent-deep)" />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="128" rx="70" ry="6" fill="#000" opacity="0.25" />
      <rect x="16" y="78" width="40" height="50" rx="6" fill="#a7a7ad" className="nc-grow-up" style={{ animationDelay: '0.15s' }} />
      <rect x="60" y="56" width="40" height="72" rx="6" fill="url(#nc-podium-1)" className="nc-grow-up" />
      <rect x="104" y="92" width="40" height="36" rx="6" fill="#a77044" className="nc-grow-up" style={{ animationDelay: '0.3s' }} />
      <g fontFamily="var(--font-heading)" fontWeight={800} fontSize="22" textAnchor="middle">
        <text x="36" y="110" fill="#0b0f14" opacity="0.7">2</text>
        <text x="80" y="102" fill="var(--nc-on-accent)">1</text>
        <text x="124" y="119" fill="#0b0f14" opacity="0.7">3</text>
      </g>
      <ellipse cx="80" cy="55" rx="8" ry="2.2" fill="#000" className="nc-bounce-shadow" />
      <g transform="translate(70 18)">
        <g className="nc-bounce">
          <rect width="20" height="36" fill="transparent" />
          <g transform="translate(10 26)">
            <BallGlyph r={10} />
          </g>
        </g>
      </g>
      <g stroke="var(--nc-accent)" strokeWidth={2} strokeLinecap="round" opacity="0.8">
        <path d="M 30 62 L 26 54" className="nc-twinkle" />
        <path d="M 38 60 L 40 50" className="nc-twinkle" style={{ animationDelay: '0.5s' }} />
        <path d="M 122 76 L 126 68" className="nc-twinkle" style={{ animationDelay: '1s' }} />
      </g>
    </svg>
  );
}

/** A trio of player avatars bobbing, linked by a dotted rally line. */
export function PlayersArt({ className = '' }: { className?: string }) {
  const people: { x: number; y: number; r: number; fill: string; delay: string }[] = [
    { x: 40, y: 74, r: 22, fill: '#38bdf8', delay: '0s' },
    { x: 84, y: 52, r: 28, fill: 'var(--nc-accent)', delay: '0.6s' },
    { x: 128, y: 80, r: 20, fill: '#f472b6', delay: '1.2s' },
  ];
  return (
    <svg viewBox="0 0 160 140" className={className} aria-hidden fill="none">
      <defs>
        <BallDefs />
      </defs>
      <path d="M 40 74 Q 62 40 84 52 Q 108 62 128 80" stroke="var(--nc-ink-muted)" strokeWidth={1.6} strokeDasharray="3 5" opacity="0.6" />
      {people.map((p, i) => (
        <g key={i} className="nc-float" style={{ animationDelay: p.delay }}>
          <circle cx={p.x} cy={p.y} r={p.r + 4} fill={p.fill} opacity="0.18" />
          <circle cx={p.x} cy={p.y} r={p.r} fill="var(--nc-surface)" stroke={p.fill} strokeWidth={3} />
          <circle cx={p.x} cy={p.y - p.r * 0.22} r={p.r * 0.32} fill={p.fill} />
          <path
            d={`M ${p.x - p.r * 0.55} ${p.y + p.r * 0.58} Q ${p.x} ${p.y + p.r * 0.05} ${p.x + p.r * 0.55} ${p.y + p.r * 0.58}`}
            stroke={p.fill}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </g>
      ))}
      <g transform="translate(112 34)" className="nc-float-slow">
        <g className="nc-spin">
          <BallGlyph r={8} />
        </g>
      </g>
      <Sparkles points={[[20, 30, 2.5], [146, 40, 3], [70, 118, 2.2]]} />
    </svg>
  );
}

/** Auction gavel tapping, with coins popping. */
export function GavelArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 140" className={className} aria-hidden fill="none">
      <defs>
        <linearGradient id="nc-gavel-wood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>
      <ellipse cx="66" cy="122" rx="54" ry="8" fill="#000" opacity="0.25" />
      <rect x="22" y="106" width="72" height="14" rx="4" fill="url(#nc-gavel-wood)" />
      <rect x="32" y="98" width="52" height="10" rx="3" fill="#92400e" />
      <g transform="translate(122 106) rotate(-58)">
        <g className="nc-swing-left" style={{ animationDuration: '1.6s' }}>
          <rect x="-4" y="-62" width="8" height="62" rx="4" fill="url(#nc-gavel-wood)" />
          <rect x="-24" y="-84" width="48" height="26" rx="7" fill="url(#nc-gavel-wood)" />
          <rect x="-16" y="-84" width="4" height="26" fill="var(--nc-gold-bright)" />
          <rect x="12" y="-84" width="4" height="26" fill="var(--nc-gold-bright)" />
          <rect x="-24" y="-84" width="48" height="8" rx="4" fill="#fff" opacity="0.18" />
        </g>
      </g>
      {[
        { x: 30, y: 70, d: '0s' },
        { x: 128, y: 62, d: '0.8s' },
        { x: 112, y: 92, d: '1.5s' },
      ].map((c, i) => (
        <g key={i} className="nc-float" style={{ animationDelay: c.d }}>
          <circle cx={c.x} cy={c.y} r="9" fill="var(--nc-gold-bright)" />
          <circle cx={c.x} cy={c.y} r="6" fill="none" stroke="var(--nc-gold-highlight)" strokeWidth={1.5} />
        </g>
      ))}
      <Sparkles points={[[20, 30, 2.5], [146, 24, 3]]} />
    </svg>
  );
}

/** A shield with a key: guests and access. */
export function ShieldArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 140" className={className} aria-hidden fill="none">
      <defs>
        <linearGradient id="nc-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--nc-accent)" />
          <stop offset="100%" stopColor="var(--nc-accent-deep)" />
        </linearGradient>
      </defs>
      <circle cx="80" cy="66" r="54" fill="var(--nc-accent)" opacity="0.08" />
      <g className="nc-float-slow">
        <path d="M 80 18 L 118 32 V 64 C 118 92 98 110 80 118 C 62 110 42 92 42 64 V 32 Z" fill="url(#nc-shield)" />
        <path d="M 80 28 L 108 39 V 64 C 108 86 94 100 80 107 Z" fill="#fff" opacity="0.18" />
        <circle cx="80" cy="60" r="10" fill="none" stroke="var(--nc-on-accent)" strokeWidth={5} />
        <path d="M 80 70 V 90 M 80 80 H 88 M 80 88 H 86" stroke="var(--nc-on-accent)" strokeWidth={5} strokeLinecap="round" />
      </g>
      <Sparkles points={[[26, 34, 2.5], [138, 30, 3], [136, 104, 2.2]]} />
    </svg>
  );
}
