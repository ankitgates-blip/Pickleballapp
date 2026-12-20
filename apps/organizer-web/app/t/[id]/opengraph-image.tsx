import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { timeslotLabel } from '@/lib/tournament/timeslots';

// The picture WhatsApp shows above a shared join link: league name, date, venue and
// how many spots are left, in the Night Court colours.
export const alt = 'PickleRally DXB league';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const [{ data: t }, { count }, font, logo] = await Promise.all([
    supabase.from('tournaments').select('name, date, timeslot, max_players, completed_at, venues(name)').eq('id', id).single(),
    supabase.from('players').select('id', { count: 'exact', head: true }).eq('tournament_id', id),
    readFile(join(process.cwd(), 'public/fonts/barlow-condensed-latin-700-normal.woff')),
    readFile(join(process.cwd(), 'public/logo.png')),
  ]);

  const venue = t?.venues as { name: string } | { name: string }[] | null | undefined;
  const venueName = Array.isArray(venue) ? (venue[0]?.name ?? '') : (venue?.name ?? '');
  const players = count ?? 0;
  const status = !t
    ? ''
    : t.completed_at
      ? 'Results are in'
      : t.max_players != null
        ? players >= t.max_players
          ? `Full · ${players}/${t.max_players} players`
          : `${t.max_players - players} spots left · ${players}/${t.max_players} signed up`
        : `${players} signed up · tap to join`;
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0b0f14', color: '#f1f5f9', padding: 64, fontFamily: 'Barlow Condensed', position: 'relative' }}>
        <div style={{ position: 'absolute', top: -160, right: -160, width: 520, height: 520, borderRadius: 9999, background: 'radial-gradient(circle, rgba(212,255,58,0.35), rgba(212,255,58,0) 70%)', display: 'flex' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <img src={logoSrc} width={72} height={72} style={{ borderRadius: 9999, border: '3px solid #d4ff3a' }} alt="" />
          <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, letterSpacing: 2 }}>
            PICKLE<span style={{ color: '#d4ff3a' }}>RALLY</span>
            <span style={{ color: '#94a3b8', fontSize: 24, marginLeft: 12, alignSelf: 'center', letterSpacing: 6 }}>DXB</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 30, color: '#d4ff3a', letterSpacing: 4, textTransform: 'uppercase' }}>
            {t ? `${t.date} · ${venueName} · ${timeslotLabel(t.timeslot)}` : ''}
          </div>
          <div style={{ display: 'flex', fontSize: 92, fontWeight: 700, lineHeight: 1.05, marginTop: 12, textTransform: 'uppercase' }}>
            {t?.name ?? 'League'}
          </div>
        </div>
        <div style={{ display: 'flex', alignSelf: 'flex-start', background: '#d4ff3a', color: '#0b0f14', fontSize: 34, fontWeight: 700, padding: '14px 28px', borderRadius: 16 }}>
          {status}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Barlow Condensed', data: font, weight: 700, style: 'normal' }] }
  );
}
