import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { DAYS, MENU, SLOTS, WORKOUTS, KITCHEN, FOODS, GROUPS, photoFor, nextMeal } from './app/data.js';
import { PHOTOS } from './app/photos.js';
globalThis.matchMedia = () => ({ matches: false });
const { figure } = await import('./app/figures.js');

test('every dish and ingredient has a credited photo', () => {
  const names = [...DAYS.flatMap(d => MENU[d]), ...SLOTS.flatMap(s => [s.dish('Monday'), ...(s.swaps || [])]), ...KITCHEN.map(k => k[0])];
  for (const n of names) {
    const k = photoFor(n), p = PHOTOS[k];
    assert.ok(p && (p.ai || p.supplied || p.by && p.lic && p.page && p.licurl), `${n} -> ${k}`);
    assert.ok(existsSync(`app/photos/${k}.jpg`), k);
  }
});
test('every exercise has a figure', () => { for (const [, moves] of Object.values(WORKOUTS)) for (const [m] of moves) assert.ok(PHOTOS[photoFor(m)] || figure(photoFor(m)), m); });
test('offline copy includes every app file', () => {
  const sw = readFileSync('app/sw.js', 'utf8');
  for (const f of readdirSync('app/photos')) assert.ok(sw.includes(f.replace('.jpg', '')), f);
  for (const f of readdirSync('app/img')) assert.ok(sw.includes(`'img/${f}'`), f);
  assert.ok(readFileSync('app/index.html', 'utf8').includes(sw.match(/FONTS = '([^']+)'/)[1]), 'page and offline copy use the same fonts');
  for (const f of readdirSync('app')) if (f.endsWith('.js') && f !== 'sw.js') assert.ok(sw.includes(`'${f}'`), f);
});
test('featured meal follows the clock', () => {
  assert.deepEqual(nextMeal({}, 8), { id: 'breakfast', late: false });
  assert.deepEqual(nextMeal({}, 12), { id: 'lunch', late: false });
  assert.deepEqual(nextMeal({ bedtime: true }, 23), { id: 'breakfast', late: true });
  assert.equal(nextMeal(Object.fromEntries(SLOTS.map(s => [s.id, true])), 12), undefined);
});
test('nutrition library entries are complete', () => {
  for (const [name, g, kcal, protein, pic] of FOODS) {
    assert.ok(GROUPS.includes(g) && PHOTOS[pic], name);
    assert.ok(protein * 4 <= kcal, name); // protein alone cannot exceed the calories
  }
});
