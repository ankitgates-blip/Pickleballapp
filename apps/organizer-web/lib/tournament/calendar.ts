// Calendar links for a league's play slot. Leagues are always in Dubai (UTC+4, no
// daylight saving), and the timeslot names map to fixed hours (see timeslots.ts).

const SLOT_HOURS: Record<string, { start: number; end: number }> = {
  morning: { start: 7, end: 10 },
  afternoon: { start: 12, end: 15 },
  evening: { start: 18, end: 21 },
};

const DUBAI_UTC_OFFSET_HOURS = 4;

export type CalendarEvent = {
  title: string;
  date: string; // YYYY-MM-DD
  timeslot: string;
  location: string;
  url: string;
};

/** Start and end as UTC Date objects; unknown timeslots fall back to the evening slot. */
export function eventTimes(date: string, timeslot: string): { start: Date; end: Date } {
  const hours = SLOT_HOURS[timeslot] ?? SLOT_HOURS.evening;
  const [y, m, d] = date.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, hours.start - DUBAI_UTC_OFFSET_HOURS));
  const end = new Date(Date.UTC(y, m - 1, d, hours.end - DUBAI_UTC_OFFSET_HOURS));
  return { start, end };
}

/** 2026-12-20T14:00:00.000Z -> 20261220T140000Z */
function icsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const { start, end } = eventTimes(event.date, event.timeslot);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${icsStamp(start)}/${icsStamp(end)}`,
    location: event.location,
    details: `League page: ${event.url}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
}

/** A single-event iCalendar file (Apple Calendar, Outlook, most Android calendars). */
export function buildIcs(event: CalendarEvent, uid: string, now: Date = new Date()): string {
  const { start, end } = eventTimes(event.date, event.timeslot);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PickleRally DXB//League//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}@picklerally`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(start)}`,
    `DTEND:${icsStamp(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    `DESCRIPTION:${escapeIcsText(`League page: ${event.url}`)}`,
    `URL:${event.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** Google Maps search for the venue, since venues have no stored address. */
export function venueMapUrl(venueName: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venueName} pickleball Dubai`)}`;
}
