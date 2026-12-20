import { describe, expect, it } from 'vitest';
import { buildIcs, eventTimes, googleCalendarUrl, venueMapUrl } from './calendar';

const event = { title: 'Sunday Social; Round Robin', date: '2026-12-20', timeslot: 'evening', location: 'Pickleturf', url: 'https://example.com/t/1' };

describe('calendar', () => {
  it('converts Dubai slot hours to UTC', () => {
    const { start, end } = eventTimes('2026-12-20', 'evening');
    expect(start.toISOString()).toBe('2026-12-20T14:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-20T17:00:00.000Z');
    expect(eventTimes('2026-12-20', 'morning').start.toISOString()).toBe('2026-12-20T03:00:00.000Z');
  });

  it('builds a Google Calendar link with UTC times', () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.searchParams.get('dates')).toBe('20261220T140000Z/20261220T170000Z');
    expect(url.searchParams.get('text')).toBe('Sunday Social; Round Robin');
  });

  it('builds an escaped ics file', () => {
    const ics = buildIcs(event, 'abc', new Date('2026-12-01T00:00:00Z'));
    expect(ics).toContain('DTSTART:20261220T140000Z');
    expect(ics).toContain('SUMMARY:Sunday Social\\; Round Robin');
    expect(ics).toContain('UID:abc@picklerally');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });

  it('links to a map search for the venue', () => {
    expect(venueMapUrl('Picklers')).toContain('query=Picklers%20pickleball%20Dubai');
  });
});
