import { readFileSync } from 'node:fs';
/**
 * THE HOME DAY PLAN — the pure logic under the 2026-09-26 home redesign.
 *
 * `planDay` decides what the home page says: one Up next, the rest of today in
 * order (morning before evening), finished things for "Done today", prayer as
 * an invitation, and — for a Keeper only — the Keepers' list. These tests hold
 * it to the approved mockup's rules (design/home-mockup.html) using only the
 * payload shapes the server already sends.
 */

import { describe, expect, test } from 'bun:test';
import type {
  SchoolState,
  HomeWidgets,
  ScriptoriumWidget,
  TellyState,
} from '../client/src/api.ts';
import {
  ageOn,
  birthdayLine,
  doneLine,
  greeting,
  homeDateLine,
  isYoungReader,
  joinWords,
  planDay,
  type DayPlan,
  type HomeItem,
} from '../client/src/home-plan.ts';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Person } from '../client/src/api.ts';
import { element, mounted } from './fixtures/prayer-session-harness.ts';

/** Saturday 26 September 2026, 8:00 in the morning, local time. */
const MORNING = new Date(2026, 8, 26, 8, 0);
/** Friday 25 September 2026, 8:00 — a school day, for the lines only asked on one. */
const SCHOOL_MORNING = new Date(2026, 8, 25, 8, 0);
const EVENING = new Date(2026, 8, 26, 19, 0);

const VERSES: ScriptoriumWidget = {
  due: 30,
  mastered: 12,
  studied_today: { reviews: 0, minutes: 0 },
  decks: [
    { id: 'd1', name: 'Quiz', due: 18, fresh: 0 },
    { id: 'd2', name: 'Family Verses', due: 12, fresh: 2 },
    { id: 'd3', name: 'Japanese', due: 0, fresh: 5 },
  ],
  verses: 40,
};

const TELLY_ON: TellyState = {
  now: '2026-09-26T19:00:00.000Z',
  day: '2026-09-26',
  tz: 'America/Chicago',
  plex: { configured: true, reachable: true, unreachable_at: null, unreachable_at_label: null },
  budgets: [],
  now_playing: [{
    device_id: 'tv', device: 'Living room TV', title: 'Bluey', subtitle: null, category: 'shows',
    label: 'shows', state: 'playing', budget_id: null, warning: false, remaining_minutes: 25,
  }],
  line: '25 min of shows left · closes 8:30 pm',
};

function plan(widgets: HomeWidgets, extra: Partial<Parameters<typeof planDay>[0]> = {}): DayPlan {
  return planDay({ role: 'member', userId: 'u_leo', widgets, now: MORNING, ...extra });
}

const keys = (items: readonly (HomeItem | null)[]) => items.map((item) => item?.key ?? null);

/** Every string the plan would put on screen, for the "never render" sweeps. */
function words(day: DayPlan): string {
  return [day.next, ...day.today, ...day.invitations, ...day.done, ...day.keepers]
    .flatMap((item) => (item ? [item.title, item.meta, item.cta, item.note ?? ''] : []))
    .join('\n');
}

describe('ISC-11 one Up next: the first unfinished thing today', () => {
  test('the next unfinished thing takes the card', () => {
    const day = plan({ scriptorium: VERSES });
    expect(day.next?.key).toBe('verses');
    // Three decks: the button opens the picker, not everything (2026-11-12).
    expect(day.next?.href).toBe('/remembrall');
    expect(day.next?.cta).toBe('Choose what to study');
    const single = plan({ scriptorium: { ...VERSES, decks: [VERSES.decks[0]!] } });
    expect(single.next?.href).toBe('/review');
    expect(single.next?.cta).toBe('Begin');
    expect(keys(day.done)).toEqual([]);
    expect(keys(day.today)).toEqual([]);
  });

  test('nothing left to do: no Up next, and the done list carries the day', () => {
    const day = plan({
      scriptorium: { ...VERSES, due: 0, studied_today: { reviews: 30, minutes: 12 } },
    });
    expect(day.next).toBeNull();
    expect(day.toGo).toBe(0);
    expect(keys(day.done)).toEqual(['verses']);
    expect(day.done[0]!.meta).toBe('30 reviewed');
    expect(doneLine(day.done)).toBe('Your verses are done.');
  });

  test("a guest's empty payload plans an empty day and throws nothing", () => {
    const day = planDay({ role: 'guest', userId: 'g', widgets: {}, now: MORNING });
    expect(day).toEqual({ next: null, today: [], invitations: [], done: [], keepers: [], toGo: 0 });
  });
});

describe('ISC-12 Yours today: only what needs her, morning before evening', () => {
  test("Leo's morning, in the order of the day", () => {
    // A school day, so the narration line is asked and takes its place in the order.
    const day = plan(
      {
        owlery: { sealed: 1 },
        scriptorium: { ...VERSES, due: 21 },
        school: { enabled: true, admin: false, latest_grade: null },
      },
      { school: null, now: SCHOOL_MORNING },
    );
    expect(keys([day.next, ...day.today])).toEqual(['letters', 'verses', 'school']);
    expect(words(day)).not.toMatch(/morning rooms|evening rooms|open my rooms/i);
    const letter = [day.next!, ...day.today].find((item) => item.key === 'letters')!;
    expect(letter.title).toBe('A letter is waiting for you');
    expect(letter.letter).toBe(true);
  });

  test('verses and copywork retain their order when the room line is retired', () => {
    const day = plan(
      {
        scriptorium: VERSES,
        copywork: { assignments: [{ id: 'c', reference: 'Psalm 23', text: '…', reps_done: 1, reps_assigned: 3 }] },
      },
      { now: MORNING },
    );
    expect(keys([day.next, ...day.today])).toEqual(['verses', 'copywork']);
    expect(day.today.at(-1)!.slot).toBe('any');
    expect(day.today[0]!.meta).toBe('Psalm 23 · 1 of 3 times');
  });

  test('a module with nothing for her says nothing at all', () => {
    const day = plan({
      scriptorium: { ...VERSES, due: 0, studied_today: { reviews: 0, minutes: 0 } },
      owlery: { sealed: 0 },
      copywork: { assignments: [] },
      school: { enabled: false, admin: false, latest_grade: null },
      tasks: { day: '2026-10-24', current_part: 'morning', user_id: 'u', read_aloud: false, items: [] },
      map: { candles: 0, quiet: true },
      training: null,
      typing: { on_board: true, best_this_week: null, gain: null, status: 'none' },
      grocery: { needs: 4 },
    });
    expect(day).toEqual({ next: null, today: [], invitations: [], done: [], keepers: [], toGo: 0 });
  });

  test('the words the old home said and the new one never does, over a busy corpus', () => {
    const corpus: HomeWidgets[] = [
      { map: { candles: 0, quiet: true }, tasks: { day: '2026-10-24', current_part: 'morning', user_id: 'u', read_aloud: false, items: [] }, typing: { on_board: true, best_this_week: null, gain: null, status: 'none' } },
      { scriptorium: VERSES, owlery: { sealed: 3 }, grocery: { needs: 5 }, telly: TELLY_ON },
    ];
    const said = corpus.flatMap((widgets) => (['admin', 'member'] as const).map((role) =>
      words(planDay({ role, userId: 'u', widgets, now: MORNING }))));
    expect(said.join('').length).toBeGreaterThan(100);
    for (const text of said) {
      expect(text).not.toMatch(/nothing today|candles? burns?|no run yet|the house is quiet/i);
    }
  });

});

describe('ISC-13 finished things fold into Done today', () => {
  test('a letter is never "done": reading is private, so it simply stops waiting', () => {
    expect(keys(plan({ owlery: { sealed: 0 } }).done)).toEqual([]);
    expect(keys(plan({ owlery: { sealed: 2 } }).done)).toEqual([]);
    expect(plan({ owlery: { sealed: 2 } }).next?.title).toBe('2 letters are waiting for you');
  });
});

describe('ISC-14 For the Keepers: admins only, and only when a parent is needed', () => {
  const busy: HomeWidgets = {
    grocery: { needs: 5 },
    school: {
      enabled: false, admin: true,
      latest_grade: { grade: 'B-', student_name: 'Maya', reading: 'The Hobbit', graded_at: MORNING.toISOString() },
    },
    telly: TELLY_ON,
  };

  test('a Keeper sees each thing that needs a parent, in one list', () => {
    const day = planDay({ role: 'admin', userId: 'u_alex', widgets: busy, now: MORNING });
    expect(keys(day.keepers)).toEqual(['keeper-school', 'keeper-grocery', 'keeper-telly']);
    expect(day.keepers.map((item) => item.href)).toEqual(['/school/keeper', '/grocery', '/telly/keeper']);
    expect(day.keepers[0]!.meta).toBe('Maya’s narration came back B-. Have a look');
    expect(day.keepers[1]!.meta).toBe('5 things on the list, ready to order');
    expect(day.keepers[2]!.meta).toBe(TELLY_ON.line);
  });

  test('members and guests never get the list, whatever the payload holds', () => {
    for (const role of ['member', 'guest'] as const) {
      expect(planDay({ role, userId: 'u', widgets: busy, now: MORNING }).keepers).toEqual([]);
    }
  });

  test('a quiet house leaves a Keeper with an empty list, so the section never renders', () => {
    const day = planDay({
      role: 'admin', userId: 'u_alex', now: MORNING,
      widgets: {
        grocery: { needs: 0 },
        school: { ...busy.school!, latest_grade: { ...busy.school!.latest_grade!, graded_at: '2026-09-20T12:00:00.000Z' } },
        telly: { ...TELLY_ON, now_playing: [] },
        tasks: { day: '2026-10-24', current_part: 'morning', user_id: 'u_alex', read_aloud: false, items: [], koin_asks_waiting: 0 },
      },
    });
    expect(day.keepers).toEqual([]);
  });

  test('ISC-2: waiting Burrow Koin asks add a For the Keepers row linking to /wall-settings/asks for admins only', () => {
    const one = planDay({
      role: 'admin', userId: 'u_alex', now: MORNING,
      widgets: { tasks: { day: '2026-11-25', current_part: 'morning', user_id: 'u_alex', read_aloud: false, items: [], koin_asks_waiting: 1 } },
    });
    expect(one.keepers).toEqual([expect.objectContaining({
      key: 'keeper-wall',
      icon: 'door',
      title: 'The kitchen wall',
      meta: '1 ask waiting in the shop',
      href: '/wall-settings/asks',
    })]);
    const three = planDay({
      role: 'admin', userId: 'u_sam', now: MORNING,
      widgets: { tasks: { day: '2026-11-25', current_part: 'morning', user_id: 'u_sam', read_aloud: false, items: [], koin_asks_waiting: 3 } },
    });
    expect(three.keepers[0]!.meta).toBe('3 asks waiting in the shop');
    const member = planDay({
      role: 'member', userId: 'u_nora', now: MORNING,
      widgets: { tasks: { day: '2026-11-25', current_part: 'morning', user_id: 'u_nora', read_aloud: false, items: [], koin_asks_waiting: 2 } },
    });
    expect(member.keepers).toEqual([]);
  });

  test('ISC-3: Keeper Desk includes a link to /wall-settings', () => {
    const adminSrc = readFileSync(new URL('../client/src/screens/Admin.tsx', import.meta.url), 'utf8');
    expect(adminSrc).toContain('<a className="cta quiet" href="/wall-settings">The kitchen wall</a>');
  });
});

describe('narration is asked on school days only (Alex, 2026-09-26)', () => {
  const STUDENT = { enabled: true, admin: false, latest_grade: null } as const;
  const narrated = (at: Date): SchoolState => ({
    enabled: true, stt_live: false, doctrine: null, oldest_ungraded_at: null,
    books: [{ id: 'hobbit', title: 'The Hobbit', author: null, source_hint: null }],
    narrations: [{
      id: 'n1', user_id: 'u_leo', book_id: 'hobbit', declared_reading: null, mode: 'oral',
      media_id: null, status: 'recorded', transcript: null, stt_meta: null, retake_of: null,
      created_at: at.toISOString(), transcribed_at: null, graded_at: null,
      assessment: null, effective_grade: null,
    }],
  });
  const empty: SchoolState = { ...narrated(MORNING), narrations: [] };
  const lines = (now: Date, school: SchoolState | null) => {
    const day = plan({ school: STUDENT }, { school, now });
    return {
      day,
      pending: [day.next, ...day.today].find((item) => item?.key === 'school') ?? null,
      done: day.done.find((item) => item.key === 'school') ?? null,
    };
  };

  test('Monday to Friday, a narration not yet handed in is asked, and alone it is Up next', () => {
    for (const weekday of [new Date(2026, 8, 28, 8), new Date(2026, 8, 30, 15), new Date(2026, 8, 25, 19)]) {
      const { day, pending } = lines(weekday, empty);
      expect(pending?.title, weekday.toDateString()).toBe('Narration');
      expect(day.next?.key, weekday.toDateString()).toBe('school');
      expect(day.toGo).toBe(1);
    }
    // Her School state unreachable on a school day still asks rather than hide it.
    expect(lines(SCHOOL_MORNING, null).pending?.title).toBe('Narration');
  });

  test('Saturday and Sunday, a pending narration never appears and never becomes Up next', () => {
    for (const weekend of [MORNING, new Date(2026, 8, 26, 20), new Date(2026, 8, 27, 8), new Date(2026, 8, 27, 23, 30)]) {
      for (const school of [empty, null]) {
        const { day, pending, done } = lines(weekend, school);
        expect(pending, weekend.toDateString()).toBeNull();
        expect(done).toBeNull();
        expect(day.next).toBeNull();
        expect(day.toGo).toBe(0);
      }
    }
    // With other work on a Saturday, the order simply has no narration in it.
    const busy = plan(
      { scriptorium: VERSES, school: STUDENT },
      { school: empty, now: MORNING },
    );
    expect(keys([busy.next, ...busy.today])).toEqual(['verses']);
  });

  test('a narration handed in on a weekend still shows as done today', () => {
    for (const weekend of [new Date(2026, 8, 26, 11), new Date(2026, 8, 27, 16)]) {
      const { pending, done } = lines(weekend, narrated(new Date(weekend.getTime() - 60 * 60_000)));
      expect(pending).toBeNull();
      expect(done?.title).toBe('Narration');
      expect(done?.meta).toBe('The Hobbit');
    }
  });

  test("the Keepers' School line is unchanged on a weekend", () => {
    const grade = { grade: 'A-', student_name: 'Maya', reading: 'The Hobbit', graded_at: MORNING.toISOString() };
    const day = planDay({
      role: 'admin', userId: 'u_alex', now: new Date(2026, 8, 26, 18),
      widgets: { school: { enabled: false, admin: true, latest_grade: grade } },
    });
    expect(day.keepers.map((item) => item.key)).toEqual(['keeper-school']);
    expect(day.keepers[0]!.meta).toBe('Maya’s narration came back A-. Have a look');
  });
});

describe('ISC-22 the younger girls: member and under 11, or no birthday on file', () => {
  const today = new Date(2026, 8, 26);
  test('the rule, at its edges', () => {
    expect(isYoungReader({ role: 'member', birthday: '2017-03-02' }, today)).toBe(true); // Nora, 9
    expect(isYoungReader({ role: 'member', birthday: '2015-09-27' }, today)).toBe(true); // 11 tomorrow
    expect(isYoungReader({ role: 'member', birthday: '2015-09-26' }, today)).toBe(false); // 11 today
    expect(isYoungReader({ role: 'member', birthday: '2014-05-10' }, today)).toBe(false); // Maya, 12
    expect(isYoungReader({ role: 'member', birthday: null }, today)).toBe(true);
    expect(isYoungReader({ role: 'member' }, today)).toBe(true);
    expect(isYoungReader({ role: 'member', birthday: 'not a date' }, today)).toBe(true);
    expect(isYoungReader({ role: 'admin', birthday: null }, today)).toBe(false);
    expect(isYoungReader({ role: 'guest', birthday: '2020-01-01' }, today)).toBe(false);
    expect(ageOn('2017-03-02', today)).toBe(9);
    expect(ageOn(null, today)).toBeNull();
  });
});

describe('the greeting line', () => {
  test('date, hello, and the one birthday line', () => {
    expect(homeDateLine(MORNING)).toBe('Saturday · 26 September');
    expect(greeting(MORNING)).toBe('Good morning');
    expect(greeting(new Date(2026, 8, 26, 14))).toBe('Good afternoon');
    expect(greeting(EVENING)).toBe('Good evening');
    const people = [
      { id: 'u_leo', name: 'Leo', birthday: '2014-09-28' },
      { id: 'u_nora', name: 'Nora', birthday: '2017-03-02' },
    ];
    expect(birthdayLine(people, 'u_alex', MORNING)).toBe('Leo turns 12 on Monday.');
    expect(birthdayLine(people, 'u_leo', MORNING)).toBe('You turn 12 on Monday.');
    expect(birthdayLine(people, 'u_leo', new Date(2026, 8, 28, 8))).toBe('Happy birthday! You are 12 today.');
    expect(birthdayLine([{ id: 'x', name: 'X', birthday: '2000-01-01' }], 'u', MORNING)).toBeNull();
    expect(joinWords(['a', 'b', 'c'])).toBe('a, b and c');
  });
});

// Alex, 2026-11-03, on the live Today page: "Remove the \"what can your family pray for you\" and the Home Screen stuff."
// The Today page carries no prayer card: no "prayed for you" line, no ask prompt.
describe('no prayer card on Today', () => {
  test('no prayer card on Today: Home renders no prayed-for line and no ask form', () => {
    const src = readFileSync(new URL('../client/src/screens/Home.tsx', import.meta.url), 'utf8');
    expect(src.length).toBeGreaterThan(1000);
    for (const gone of ['HomePrayedFor', 'PrayerAskForm', 'home-foryou', 'home-askprompt', 'prayed for you', 'What can your family pray for you']) expect(src).not.toContain(gone);
  });
});

test('a recitation with parts waiting keeps the verses line after the shared day is spent', () => {
  const spent: ScriptoriumWidget = { ...VERSES, due: 0, decks: [
    { id: 'd1', name: 'Family Verses', due: 0, fresh: 0, guided: 0 },
    { id: 'd2', name: 'Recitation', due: 0, fresh: 0, guided: 1 },
  ] };
  const day = plan({ scriptorium: spent });
  expect(day.next?.key).toBe('verses');
  expect(day.next?.meta).toBe('1 waiting · Recitation');
  expect(day.next?.href).toBe('/remembrall');
});
