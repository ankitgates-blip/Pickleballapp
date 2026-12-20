// A one-shot confetti burst over a champion moment. Deterministic positions
// (no Math.random) so server and client render the same markup.
const COLORS = ['var(--nc-accent)', 'var(--nc-gold-bright)', 'var(--nc-gold-highlight)', '#38bdf8', '#f472b6', '#f8fafc'];

const PIECES = Array.from({ length: 36 }, (_, i) => {
  const left = (i * 37) % 100;
  return {
    left: `${left}%`,
    color: COLORS[i % COLORS.length],
    delay: `${((i * 7) % 12) * 0.08}s`,
    dur: `${2.2 + ((i * 5) % 7) * 0.18}s`,
    drift: `${(((i * 13) % 9) - 4) * 14}px`,
    turn: `${360 + ((i * 11) % 5) * 120}deg`,
    round: i % 3 === 0,
  };
});

export default function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[340px] overflow-hidden">
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="nc-confetti-piece"
          style={{
            left: p.left,
            background: p.color,
            borderRadius: p.round ? '9999px' : undefined,
            width: p.round ? 8 : undefined,
            height: p.round ? 8 : undefined,
            ['--nc-delay' as string]: p.delay,
            ['--nc-dur' as string]: p.dur,
            ['--nc-drift' as string]: p.drift,
            ['--nc-turn' as string]: p.turn,
          }}
        />
      ))}
    </div>
  );
}
