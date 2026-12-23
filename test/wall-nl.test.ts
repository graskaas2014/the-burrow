import { expect, test } from 'bun:test';
import { dayLanguage, nlDate, nlEventTime, nlTime } from '../client/src/wall/day-language.ts';
import { allDayDays, timedDays } from '../server/modules/calendar/time.ts';
import type { CalendarEvent } from '../client/src/api.ts';

const lesson: CalendarEvent = {
  id: 'family:1', feed: 'family', title: 'Pianoles', location: null, all_day: false,
  start: '2026-03-30T07:00:00Z', end: '2026-03-30T08:30:00Z',
  start_date: null, end_date: null, days: ['2026-03-30'], start_label: null, end_label: null,
};

test('English fallback and Dutch language selection', () => {
  expect(['', '?lang=en', '?lang=fr', '?lang=nl', '?lang=nl-NL'].map(dayLanguage))
    .toEqual(['en', 'en', 'en', 'nl', 'nl']);
});

test('Amsterdam clock and date on a summer-time Monday', () => {
  expect(nlEventTime(lesson, true)).toBe('09:00–10:30');
  expect(nlDate(new Date('2026-03-29T22:00:00Z'))).toBe('maandag 30 maart');
  expect(nlTime('2026-03-29T22:00:00Z')).toBe('00:00');
});

test('date-only event stays on its calendar day across the spring clock change', () => {
  const days = allDayDays('2026-03-29', '2026-03-30');
  expect(days).toEqual(['2026-03-29']);
  expect(nlEventTime({ ...lesson, days, start: null, end: null, all_day: true,
    start_date: days[0]!, end_date: '2026-03-30' }, true)).toBe('Hele dag');
});

test('an overnight appointment spans two Amsterdam dates', () => {
  const start = '2026-12-22T22:45:00Z', end = '2026-12-22T23:15:00Z';
  expect(nlEventTime({ ...lesson, start, end }, true)).toBe('23:45–00:15');
  expect(timedDays(Date.parse(start), Date.parse(end), 'Europe/Amsterdam')).toEqual(['2026-12-22', '2026-12-23']);
});

test('Dutch empty day, Monday week start and date rollover in an isolated panel', () => {
  // A fresh module graph avoids changing the language of other wall tests.
  const result = Bun.spawnSync([process.execPath, '-e', `
    globalThis.window = {location:{search:'?lang=nl'}};
    const {todayCard} = await import('./client/src/wall/home/today.ts');
    const {weekStart, WEEK_HEADS} = await import('./client/src/wall/kit/pickers.ts');
    const {houseClock} = await import('./client/src/wall/home/header.ts');
    const now = new Date('2026-12-22T23:05:00Z');
    const card = todayCard({date:'2026-12-23', events:[], feeds:[{state:'connected', stale:false}]}, now);
    console.log(JSON.stringify([card.empty, weekStart('2026-12-27'), WEEK_HEADS[0], houseClock(now)]));
  `]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  expect(JSON.parse(result.stdout.toString())).toEqual(['Vandaag geen afspraken', '2026-12-21', 'MA',
    { date: 'woensdag 23 december', time: '00:05', half: '' }]);
});

test('Dutch weeks and month requests agree on Monday through Sunday across DST', () => {
  // The wall selects its language once at module load. Isolate that from English tests.
  const result = Bun.spawnSync([process.execPath, '-e', `
    globalThis.window = { location: { search: '?lang=nl' } };
    const week = await import('./client/src/wall/views/week/week.ts');
    const month = await import('./client/src/wall/views/month.ts');
    const { wallMonthGrid } = await import('./server/modules/calendar/wall.ts');
    const days = month.monthWeeks({ year: 2026, month: 2 }).flat();
    console.log(JSON.stringify([week.weekOf('2026-03-29'), week.weekTitle('2026-03-30'),
      week.rangeClock(570, 780), days[0], days.at(-1), wallMonthGrid('2026-03', true)]));
  `]);
  expect(result.stderr.toString()).toBe('');
  expect(JSON.parse(result.stdout.toString())).toEqual(['2026-03-23', '30 mrt – 5 apr', '09:30–13:00',
    '2026-02-23', '2026-04-05', { from: '2026-02-23', to: '2026-04-05' }]);
});
