import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, same } from './app/merge.js';
import { defaultReminders, cleanReminders, due, toCalendar } from './app/reminders.js';
import { clean, empty } from './app/store.js';
import { takeAnswers } from './app/phone.js';
import { dueNow } from './supabase/functions/remind/due.js';

test('changes from two devices are both kept', () => {
  const base = { days: { d: { eaten: { lunch: true } } }, name: 'A' };
  const phone = { days: { d: { eaten: { lunch: true, dinner: true } } }, name: 'A' };
  const pc = { days: { d: { eaten: {} }, e: { water: 2 } }, name: 'B' };
  assert.deepEqual(merge(base, phone, pc), { days: { d: { eaten: { dinner: true } }, e: { water: 2 } }, name: 'B' });
});
test('same value changed twice: mine wins, or theirs when first linking', () => {
  assert.equal(merge({ n: 1 }, { n: 2 }, { n: 3 }).n, 2);
  assert.equal(merge({ n: 1 }, { n: 2 }, { n: 3 }, true).n, 3);
  assert.deepEqual(merge(empty(), empty(), { ...empty(), name: 'Ama' }, true).name, 'Ama');
});
test('a reminder deleted on one device stays deleted', () => assert.deepEqual(merge({ a: 1, b: 1 }, { a: 1 }, { a: 1, b: 1, c: 1 }), { a: 1, c: 1 }));
test('same ignores key order', () => assert.ok(same({ a: 1, b: [1] }, { b: [1], a: 1 })));

const monday = (h, m) => new Date(2026, 11, 28, h, m);
const ids = (...a) => due(...a).map(r => r.id);
test('reminders come due once, on their days', () => {
  const list = defaultReminders();
  assert.deepEqual(ids(list, {}, monday(12, 59), monday(13, 0)), ['lunch']);
  assert.deepEqual(ids(list, {}, monday(13, 0), monday(13, 1)), []);
  assert.deepEqual(ids(list, {}, monday(17, 29), monday(17, 30)), ['workout']);
  assert.deepEqual(ids(list, {}, monday(7, 59), monday(8, 0)), []); // the weigh-in is on Sunday
});
test('missed reminders ring for 30 minutes only', () => {
  const list = defaultReminders();
  assert.deepEqual(ids(list, {}, monday(6, 0), monday(13, 20)), ['lunch']);
  assert.deepEqual(ids(list, {}, monday(6, 0), monday(13, 40)), []);
});
test('dismissing and snoozing carry over', () => {
  const list = defaultReminders();
  assert.deepEqual(ids(list, { ack: { lunch: true } }, monday(12, 59), monday(13, 0)), []);
  const day = { snooze: { lunch: +monday(13, 10) } };
  assert.deepEqual(ids(list, day, monday(13, 1), monday(13, 5)), []);
  assert.deepEqual(ids(list, day, monday(13, 9), monday(13, 10)), ['lunch']);
});
test('damaged reminders and photos are dropped', () => {
  assert.deepEqual(cleanReminders({ x: { label: 'a', time: '25:00', days: [1] }, y: null }), {});
  assert.equal(clean({ photo: 'data:image/svg+xml;base64,AAAA' }).photo, '');
  assert.equal(clean({ photo: 'data:image/jpeg;base64,AAAA" onload="x' }).photo, '');
  assert.ok(clean({}).reminders.lunch);
});
test('calendar file', () => {
  const c = toCalendar({ w: { label: 'Gym, legs', time: '17:30', days: [1, 3], on: true }, off: { label: 'x', time: '10:00', days: [1], on: false } }, new Date(2026, 11, 29, 9));
  assert.match(c, /DTSTART:20261230T173000/);
  assert.match(c, /BYDAY=MO,WE/);
  assert.match(c, /Gym\\, legs/);
  assert.equal(c.match(/BEGIN:VEVENT/g).length, 1);
});
test('alarm sender uses each person\'s own time zone and skips finished meals', () => {
  const plan = { ...empty(), alarms: true }, now = new Date('2026-12-28T13:00:20Z');
  assert.deepEqual(dueNow(plan, 'Africa/Accra', now), [{ id: 'lunch', label: 'Lunch', date: '2026-12-28' }]);
  assert.deepEqual(dueNow(plan, 'Europe/Paris', now), []);
  assert.deepEqual(dueNow({ ...plan, days: { '2026-12-28': { eaten: { lunch: true } } } }, 'Africa/Accra', now), []);
  assert.deepEqual(dueNow({ ...plan, days: { '2026-12-28': { snooze: { dinner: +now } } } }, 'Africa/Accra', now).map(r => r.id), ['lunch', 'dinner']);
  assert.deepEqual(dueNow({ ...plan, alarms: false }, 'Africa/Accra', now), []);
  assert.deepEqual(dueNow(plan, 'Not/AZone', now), []);
});
test('answers from the phone alarm go into the right day', () => {
  const plan = { days: { '2026-12-28': { eaten: { lunch: true }, water: 2 } } };
  const upTo = takeAnswers(plan, [{ id: 'dinner', how: 'done', date: '2026-12-28', until: 0, at: 5 }, { id: 'water', how: 'done', date: '2026-12-28', until: 0, at: 9 }, { id: 'lunch', how: 'off', date: '2026-12-29', until: 0, at: 7 }, { id: 'bedtime', how: 'snooze', date: '2026-12-29', until: 99, at: 8 }], id => id !== 'water');
  assert.equal(upTo, 9);
  assert.deepEqual(plan.days['2026-12-28'].eaten, { lunch: true, dinner: true });
  assert.equal(plan.days['2026-12-28'].water, 3);
  assert.equal(plan.days['2026-12-29'].eaten.lunch, undefined);
  assert.equal(plan.days['2026-12-29'].snooze.bedtime, 99);
});
