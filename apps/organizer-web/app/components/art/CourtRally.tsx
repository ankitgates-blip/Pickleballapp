'use client';

import { useId } from 'react';
import { useReducedMotion } from './useReducedMotion';

/** A pickleball, lime with its holes. Drawn around (0,0). */
export function BallGlyph({ r = 9 }: { r?: number }) {
  const hole = r * 0.16;
  return (
    <g>
      <circle r={r} fill="var(--nc-accent)" />
      <circle r={r} fill="url(#nc-ball-shade)" />
      <circle cx={-r * 0.38} cy={-r * 0.3} r={hole} fill="rgba(0,0,0,0.28)" />
      <circle cx={r * 0.32} cy={-r * 0.42} r={hole} fill="rgba(0,0,0,0.28)" />
      <circle cx={r * 0.05} cy={r * 0.08} r={hole} fill="rgba(0,0,0,0.28)" />
      <circle cx={-r * 0.32} cy={r * 0.45} r={hole} fill="rgba(0,0,0,0.28)" />
      <circle cx={r * 0.48} cy={r * 0.3} r={hole} fill="rgba(0,0,0,0.28)" />
    </g>
  );
}

/** Shared gradient defs for BallGlyph; render once per SVG. */
export function BallDefs() {
  return (
    <radialGradient id="nc-ball-shade" cx="35%" cy="30%" r="75%">
      <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
      <stop offset="45%" stopColor="#fff" stopOpacity="0" />
      <stop offset="100%" stopColor="#000" stopOpacity="0.35" />
    </radialGradient>
  );
}

function Paddle({ x, y, scale, swing, color }: { x: number; y: number; scale: number; swing: 'left' | 'right'; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={swing === 'left' ? 'nc-swing-left' : 'nc-swing-right'}>
        <rect x={-13} y={-40} width={26} height={30} rx={11} fill={color} />
        <rect x={-13} y={-40} width={26} height={30} rx={11} fill="url(#nc-paddle-sheen)" />
        <rect x={-10} y={-37} width={20} height={24} rx={9} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.2} />
        <rect x={-3.5} y={-11} width={7} height={15} rx={3} fill="#0b0f14" />
        <rect x={-3.5} y={-8} width={7} height={1.6} fill="rgba(255,255,255,0.25)" />
        <rect x={-3.5} y={-4} width={7} height={1.6} fill="rgba(255,255,255,0.25)" />
      </g>
    </g>
  );
}

/**
 * Animated hero art: a court in perspective with two paddles trading a rally
 * over the net. Pure decoration -- aria-hidden -- and it freezes into a still
 * picture when the viewer prefers reduced motion.
 */
export default function CourtRally({ className = '' }: { className?: string }) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const flightId = `nc-flight-${uid}`;
  const groundId = `nc-ground-${uid}`;
  const dur = '2.4s';

  return (
    <svg viewBox="0 0 320 190" className={className} aria-hidden fill="none">
      <defs>
        <BallDefs />
        <linearGradient id="nc-court-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="nc-court-apron" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14532d" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#166534" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="nc-paddle-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="60%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="nc-court-glow" cx="50%" cy="55%" r="60%">
          <stop offset="0%" stopColor="var(--nc-accent)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--nc-accent)" stopOpacity="0" />
        </radialGradient>
        <path id={flightId} d="M 92 128 Q 150 8 222 78 Q 160 22 92 128" />
        <path id={groundId} d="M 92 160 L 222 96 L 92 160" />
      </defs>

      <ellipse cx="160" cy="118" rx="170" ry="80" fill="url(#nc-court-glow)" />

      {/* Apron and playing surface, in perspective */}
      <path d="M 18 182 L 302 182 L 246 62 L 74 62 Z" fill="url(#nc-court-apron)" />
      <path d="M 40 172 L 280 172 L 230 70 L 90 70 Z" fill="url(#nc-court-floor)" />
      <g stroke="rgba(255,255,255,0.85)" strokeWidth={1.6} strokeLinejoin="round">
        <path d="M 40 172 L 280 172 L 230 70 L 90 70 Z" />
        {/* centre line (service courts) */}
        <path d="M 160 172 L 160 132" />
        <path d="M 160 92 L 160 70" />
        {/* kitchen lines either side of the net */}
        <path d="M 60 131 L 260 131" />
        <path d="M 72 94 L 248 94" />
      </g>
      {/* Kitchen (non-volley zone) tint */}
      <path d="M 60 131 L 260 131 L 248 94 L 72 94 Z" fill="rgba(255,255,255,0.06)" />

      {/* Ball shadow on the court */}
      <g opacity="0.5">
        <ellipse rx="7" ry="2.4" fill="#000">
          {!reduced && (
            <animateMotion dur={dur} repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keyPoints="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1">
              <mpath href={`#${groundId}`} />
            </animateMotion>
          )}
        </ellipse>
      </g>

      {/* Far paddle (behind the net) */}
      <Paddle x={232} y={96} scale={0.62} swing="right" color="#f43f5e" />

      {/* Net */}
      <g>
        <path d="M 64 114 L 256 114 L 256 100 L 64 100 Z" fill="rgba(11,15,20,0.55)" />
        <path d="M 64 114 L 256 114 L 256 100 L 64 100 Z" fill="url(#nc-net-mesh)" />
        <pattern id="nc-net-mesh" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M 0 0 L 5 5 M 5 0 L 0 5" stroke="rgba(255,255,255,0.22)" strokeWidth={0.6} />
        </pattern>
        <path d="M 62 100 L 258 100" stroke="#f8fafc" strokeWidth={2.4} strokeLinecap="round" />
        <path d="M 62 99 L 62 118 M 258 99 L 258 118" stroke="#cbd5e1" strokeWidth={3} strokeLinecap="round" />
      </g>

      {/* Ball in flight */}
      <g>
        {reduced ? (
          <g transform="translate(150 52)">
            <BallGlyph r={8} />
          </g>
        ) : (
          <g>
            <animateMotion dur={dur} repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keyPoints="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1">
              <mpath href={`#${flightId}`} />
            </animateMotion>
            <g>
              <animateTransform attributeName="transform" type="scale" values="1.15;0.7;1.15" dur={dur} repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" />
              <g className="nc-spin">
                <BallGlyph r={9} />
              </g>
            </g>
          </g>
        )}
      </g>

      {/* Near paddle (in front) */}
      <Paddle x={80} y={164} scale={1} swing="left" color="var(--nc-accent-deep)" />

      {/* Sparkles */}
      <g fill="var(--nc-accent)">
        <circle cx="34" cy="40" r="2" className="nc-twinkle" />
        <circle cx="292" cy="30" r="2.4" className="nc-twinkle" style={{ animationDelay: '0.7s' }} />
        <circle cx="270" cy="150" r="1.6" className="nc-twinkle" style={{ animationDelay: '1.3s' }} />
        <circle cx="120" cy="22" r="1.4" className="nc-twinkle" style={{ animationDelay: '1.8s' }} />
      </g>
    </svg>
  );
}
