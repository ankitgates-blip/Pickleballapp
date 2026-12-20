'use client';

import { Share2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { shareOrDownloadFile, sanitizeFileNamePart } from '@/lib/pdf/pdfShare';
import { outlineButtonClass } from '@/app/components/ui';

// A shareable PNG of every team's squad and spend, for the WhatsApp group after the
// auction. Drawn as an SVG (hidden on the page) and rasterised on tap, the same way
// as the leaderboard and Player of the Month cards.

export type SquadCardTeam = {
  teamName: string;
  ownerName: string;
  spent: number;
  remaining: number;
  players: { name: string; price: number; retained: boolean }[];
};

const WIDTH = 760;
const PAD = 32;
const COL_GAP = 20;
const COL_WIDTH = (WIDTH - PAD * 2 - COL_GAP) / 2;
const HEADER = 120;
const TEAM_HEAD = 64;
const ROW = 30;
const TEAM_PAD = 18;
const FOOTER = 48;
const FONT = "var(--font-oswald, 'Oswald'), 'Arial Narrow', sans-serif";

async function loadDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export default function SquadsShareCard({
  leagueName,
  currency,
  teams,
}: {
  leagueName: string;
  currency: string;
  teams: SquadCardTeam[];
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [status, setStatus] = useState<'idle' | 'working' | 'error'>('idle');
  const money = (n: number) => `${n.toLocaleString('en-US')} ${currency}`;

  // Two columns of team blocks; each row of the grid is as tall as its taller team.
  const blockHeight = (t: SquadCardTeam) => TEAM_HEAD + Math.max(1, t.players.length) * ROW + TEAM_PAD;
  const rows: SquadCardTeam[][] = [];
  for (let i = 0; i < teams.length; i += 2) rows.push(teams.slice(i, i + 2));
  const rowHeights = rows.map((r) => Math.max(...r.map(blockHeight)));
  const height = HEADER + rowHeights.reduce((a, b) => a + b + COL_GAP, 0) + FOOTER;

  async function share() {
    if (!svgRef.current) return;
    setStatus('working');
    try {
      const svg = svgRef.current.cloneNode(true) as SVGSVGElement;
      const font = await loadDataUrl('/fonts/oswald-variable.ttf');
      if (font) {
        const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        style.textContent = `@font-face{font-family:'Oswald Export';src:url(${font}) format('truetype');font-weight:200 900;}`;
        svg.insertBefore(style, svg.firstChild);
        svg.style.setProperty('--font-oswald', "'Oswald Export'");
      }
      const url = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' })
      );
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to render the squads card'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH * 2;
      canvas.height = height * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Failed to generate image');
      await shareOrDownloadFile(blob, `${sanitizeFileNamePart(leagueName)}-squads.png`, `${leagueName} squads`, 'image/png');
      setStatus('idle');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  }

  let y = HEADER;
  return (
    <div>
      <div className="hidden" aria-hidden="true">
        <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={WIDTH} height={height} viewBox={`0 0 ${WIDTH} ${height}`}>
          <rect width={WIDTH} height={height} fill="#0b0f14" />
          <circle cx={WIDTH - 40} cy={20} r={120} fill="#d4ff3a" opacity={0.12} />
          <text x={PAD} y={50} fill="#d4ff3a" fontFamily={FONT} fontSize={16} fontWeight={700} letterSpacing={3}>
            AUCTION SQUADS
          </text>
          <text x={PAD} y={92} fill="#f1f5f9" fontFamily={FONT} fontSize={36} fontWeight={700}>
            {clip(leagueName.toUpperCase(), 32)}
          </text>
          {rows.map((row, r) => {
            const top = y;
            y += rowHeights[r] + COL_GAP;
            return row.map((team, c) => {
              const x = PAD + c * (COL_WIDTH + COL_GAP);
              return (
                <g key={`${r}-${c}`}>
                  <rect x={x} y={top} width={COL_WIDTH} height={rowHeights[r]} rx={16} fill="#151b23" stroke="#232c38" />
                  <text x={x + 18} y={top + 32} fill="#f1f5f9" fontFamily={FONT} fontSize={22} fontWeight={700}>
                    {clip(team.teamName, 20)}
                  </text>
                  <text x={x + 18} y={top + 52} fill="#94a3b8" fontFamily={FONT} fontSize={13}>
                    {clip(`${team.ownerName} · spent ${money(team.spent)} · ${money(team.remaining)} left`, 44)}
                  </text>
                  {team.players.length === 0 && (
                    <text x={x + 18} y={top + TEAM_HEAD + 20} fill="#94a3b8" fontFamily={FONT} fontSize={15}>
                      No players
                    </text>
                  )}
                  {team.players.map((p, i) => (
                    <g key={p.name + i}>
                      <text x={x + 18} y={top + TEAM_HEAD + 20 + i * ROW} fill="#f1f5f9" fontFamily={FONT} fontSize={17}>
                        {clip(p.name, 20)}
                        {p.retained ? ' ★' : ''}
                      </text>
                      <text
                        x={x + COL_WIDTH - 18}
                        y={top + TEAM_HEAD + 20 + i * ROW}
                        fill="#d4ff3a"
                        fontFamily={FONT}
                        fontSize={17}
                        fontWeight={700}
                        textAnchor="end"
                      >
                        {money(p.price)}
                      </text>
                    </g>
                  ))}
                </g>
              );
            });
          })}
          <text x={PAD} y={height - 20} fill="#94a3b8" fontFamily={FONT} fontSize={13}>
            ★ retained before the auction · PICKLERALLY DXB
          </text>
        </svg>
      </div>
      <button type="button" onClick={share} disabled={status === 'working'} className={`${outlineButtonClass} gap-2 !px-3 !py-2`}>
        <Share2 aria-hidden size={16} />
        {status === 'working' ? 'Making image…' : status === 'error' ? 'Try again' : 'Share squads image'}
      </button>
    </div>
  );
}
