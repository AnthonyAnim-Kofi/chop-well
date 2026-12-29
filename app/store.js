import { cleanReminders, defaultReminders } from './reminders.js';
// Everything the user records, kept in this browser's storage.
const KEY = 'chop-well'; // the app's first name; changing it would lose saved plans and old backups
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isDate = k => /^\d{4}-\d\d-\d\d$/.test(k);
const flags = o => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([, v]) => v === true));

export const empty = () => ({ profile: null, days: {}, weights: {}, shop: {}, name: '', photo: '', seen: false, alarms: false, reminders: defaultReminders() });

// Keep only what the app understands, so a damaged or edited backup cannot break it.
export function clean(raw) {
  const s = empty();
  if (!isObj(raw)) return s;
  const p = raw.profile;
  if (isObj(p) && [p.kg, p.cm, p.age, p.act].every(n => Number.isFinite(n) && n > 0)) {
    s.profile = { kg: p.kg, cm: p.cm, age: p.age, act: p.act, sex: ['f', 'm'].includes(p.sex) ? p.sex : '', extra: Number.isFinite(p.extra) ? p.extra : 0, stepped: isDate(p.stepped) ? p.stepped : '' };
  }
  for (const [k, d] of Object.entries(isObj(raw.days) ? raw.days : {})) {
    if (!isDate(k) || !isObj(d)) continue;
    s.days[k] = {
      eaten: flags(d.eaten),
      swap: Object.fromEntries(Object.entries(isObj(d.swap) ? d.swap : {}).filter(([, v]) => typeof v === 'string')),
      sets: Object.fromEntries(Object.entries(isObj(d.sets) ? d.sets : {}).map(([w, o]) => [w, flags(o)])),
      ack: flags(d.ack),
      snooze: Object.fromEntries(Object.entries(isObj(d.snooze) ? d.snooze : {}).filter(([, v]) => Number.isFinite(v))),
      water: Number.isInteger(d.water) ? Math.max(0, Math.min(20, d.water)) : 0,
    };
  }
  for (const [k, w] of Object.entries(isObj(raw.weights) ? raw.weights : {})) if (isDate(k) && Number.isFinite(w) && w > 0) s.weights[k] = w;
  s.shop = flags(raw.shop);
  if (typeof raw.name === 'string') s.name = raw.name.trim().slice(0, 40);
  s.seen = raw.seen === true;
  s.alarms = raw.alarms === true;
  if (typeof raw.photo === 'string' && raw.photo.length < 200000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(raw.photo)) s.photo = raw.photo;
  if (isObj(raw.reminders)) s.reminders = cleanReminders(raw.reminders);
  return s;
}

export function load() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    return clean(JSON.parse(text || '{}'));
  } catch {
    // Unreadable: set the original aside rather than overwrite it.
    try { if (text) localStorage.setItem(KEY + '-damaged', text); } catch {}
    return empty();
  }
}

export function persist(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

export const onOtherWindow = f => addEventListener('storage', e => { if (e.key === KEY || e.key === null) f(); });

export const toBackup = state => JSON.stringify({ app: KEY, version: 1, saved: new Date().toISOString(), data: state }, null, 2);
export function fromBackup(text) {
  const o = JSON.parse(text);
  if (o?.app !== KEY || !isObj(o.data)) throw new Error('not a HealthPlus backup');
  return clean(o.data);
}
