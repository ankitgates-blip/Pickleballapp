import { createClient } from '@/lib/supabase/server';
import { buildIcs } from '@/lib/tournament/calendar';

// Serves the league as a one-event calendar file for the "Add to calendar" link on
// the public join page (Apple Calendar, Outlook, most Android calendars).
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: tournament } = await supabase
    .from('tournaments')
    .select('name, date, timeslot, venues(name)')
    .eq('id', id)
    .single();

  if (!tournament) return new Response('League not found', { status: 404 });

  const venue = tournament.venues as { name: string } | { name: string }[] | null;
  const venueName = Array.isArray(venue) ? (venue[0]?.name ?? '') : (venue?.name ?? '');
  const pageUrl = new URL(`/t/${id}`, request.url).toString();
  const ics = buildIcs(
    { title: tournament.name, date: tournament.date, timeslot: tournament.timeslot, location: `${venueName}, Dubai`, url: pageUrl },
    id
  );

  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="league-${tournament.date}.ics"`,
    },
  });
}
