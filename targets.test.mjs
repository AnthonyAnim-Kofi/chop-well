import test from 'node:test';
import assert from 'node:assert/strict';
import { targets, trend, checkProfile, gap } from './app/targets.js';
import { clean, toBackup, fromBackup } from './app/store.js';

const p = { kg: 45, cm: 165, age: 22, sex: 'f', act: 1.3, extra: 0, stepped: '' };

test('underweight adult aims for a healthy BMI first', () => {
  const t = targets(p, {});
  assert.equal(t.goal, 51); // 18.5 x 1.65^2 = 50.4
  // (450 + 1031.25 - 110 - 161) x 1.3 + 400 = 1973
  assert.deepEqual(t.c, [2000, 2100]);
  assert.deepEqual(t.protein, [60, 70]);
});
test('second goal follows the first, then hold steady', () => {
  assert.equal(targets(p, { '2026-01-01': 45, '2026-06-01': 51 }).goal, 53);
  assert.equal(targets(p, { '2026-01-01': 45, '2026-09-01': 53 }).gain, false);
});
test('goal never leaves the healthy range', () => assert.ok(targets({ ...p, kg: 67 }, {}).goal <= 24.9 * 1.65 ** 2));
test('trend', () => {
  assert.equal(trend(p, { '2026-01-01': 45, '2026-01-10': 45 }), null);
  assert.equal(trend(p, { '2026-01-01': 45, '2026-01-16': 45 }).kind, 'steady');
  assert.equal(trend(p, { '2026-01-01': 45, '2026-01-16': 44 }).kind, 'losing');
  assert.equal(trend({ ...p, extra: 300 }, { '2026-01-01': 45, '2026-01-16': 45 }).kind, 'maxed');
  assert.equal(trend({ ...p, stepped: '2026-01-16' }, { '2026-01-01': 45, '2026-01-16': 45 }), null);
});
test('refuses under 18 and high BMI', () => {
  assert.match(checkProfile({ ...p, age: 17 }), /under 18/);
  assert.match(checkProfile({ ...p, kg: 80 }), /BMI/);
  assert.equal(checkProfile(p), '');
});
test('day gap crosses clock changes', () => assert.equal(gap('2026-03-28', '2026-03-30'), 2));
test('backup round trip, and bad data dropped', () => {
  const s = clean({ profile: p, weights: { '2026-01-01': 45, bad: 3, '2026-01-02': '<b>' }, days: { '2026-01-01': { eaten: { lunch: true, x: 'y' } } } });
  assert.deepEqual(s.weights, { '2026-01-01': 45 });
  assert.deepEqual(s.days['2026-01-01'].eaten, { lunch: true });
  assert.deepEqual(fromBackup(toBackup(s)), s);
  assert.throws(() => fromBackup('{}'));
  const old = clean({ days: { '2026-01-01': { eaten: {}, water: 99 } }, name: '  Ama ' });
  assert.equal(old.days['2026-01-01'].water, 20);
  assert.equal(old.name, 'Ama');
});
