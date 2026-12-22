import type { CalendarEvent, CalendarPill } from '../api.ts';

export function dayLanguage(search = typeof window === 'undefined' ? '' : window.location?.search) {
  const lang = new URLSearchParams(search).get('lang')?.toLowerCase();
  return lang === 'nl' || lang === 'nl-nl' ? 'nl' : 'en';
}

export const dutch = dayLanguage() === 'nl';
export const dayWords = dutch
  ? { today: 'Vandaag', calendar: 'Agenda', allDay: 'Hele dag', next: 'Straks', now: 'Nu',
      ongoing: 'Nu bezig', empty: 'Vandaag geen afspraken', unsure: 'Agenda voor vandaag onbekend',
      offline: 'De agenda is nog niet gekoppeld', missing: 'Geen agenda op het scherm' }
  : { today: 'Today', calendar: 'The Calendar', allDay: 'All day', next: 'Next up', now: 'Now',
      ongoing: 'Happening now', empty: 'Nothing on the calendar today', unsure: 'Not sure what is on today',
      offline: 'The calendar is not connected yet', missing: 'The calendar is not on the wall' };

// Use the same zone as the demo server (BURROW_TZ=Europe/Amsterdam).
export const amsterdam = 'Europe/Amsterdam';
const clock = new Intl.DateTimeFormat('nl-NL', { timeZone: amsterdam, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function nlTime(value: string | number | Date) {
  const at = new Date(value);
  return Number.isFinite(at.getTime()) ? clock.format(at) : '';
}

export function nlDate(at: Date, short = false) {
  const width = short ? 'short' : 'long';
  return at.toLocaleDateString('nl-NL', { timeZone: amsterdam, weekday: width, day: 'numeric', month: width });
}

export function nlEventTime(event: CalendarEvent, range = false) {
  if (event.all_day) return 'Hele dag';
  const start = event.start && nlTime(event.start);
  const end = range && event.end && nlTime(event.end);
  return start && end ? `${start}–${end}` : start || '';
}

export function nlPill(pill: CalendarPill) {
  if (pill.kind === 'unknown') return `Beschikbaarheid van ${pill.label} onbekend`;
  if (pill.kind === 'free') return `${pill.label} is vrij`;
  const until = pill.until && nlTime(pill.until);
  return `${pill.label} is bezet${until ? ' tot ' + until : ''}`;
}
