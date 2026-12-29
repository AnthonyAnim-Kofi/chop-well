// When reminders are due. No page code here, so it can be tested on its own.
import { SLOTS } from './data.js';
import { iso } from './targets.js';

const EVERY = [0, 1, 2, 3, 4, 5, 6];
const clock = t => { const [, h, half] = /^(\d+):00 (am|pm)$/.exec(t); return String(h % 12 + (half === 'pm' ? 12 : 0)).padStart(2, '0') + ':00'; };
export const isTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const GRACE = 30; // minutes a missed reminder may still ring when the app is reopened

// Reminders are kept by id. Days are 0 for Sunday to 6 for Saturday.
export const defaultReminders = () => ({
  ...Object.fromEntries(SLOTS.filter(s => s.time !== 'Any time').map(s => [s.id, { label: s.name, time: clock(s.time), days: EVERY, on: true }])),
  water: { label: 'Drink some water', time: '15:00', days: EVERY, on: true },
  workout: { label: 'Workout', time: '17:30', days: [1, 3, 5], on: true },
  weigh: { label: 'Weekly weigh-in', time: '08:00', days: [0], on: true },
});

export function cleanReminders(raw) {
  const out = {};
  for (const [id, r] of Object.entries(raw)) {
    if (!/^[\w-]{1,40}$/.test(id) || !r || !isTime(r.time) || typeof r.label !== 'string' || !Array.isArray(r.days)) continue;
    out[id] = { label: r.label.trim().slice(0, 60) || 'Reminder', time: r.time, days: EVERY.filter(d => r.days.includes(d)), on: r.on === true };
  }
  return out;
}

export const at = (time, day) => { const [h, m] = time.split(':'), d = new Date(day); d.setHours(+h, +m, 0, 0); return d; };
export const sorted = list => Object.entries(list).map(([id, r]) => ({ id, ...r })).sort((a, b) => a.time.localeCompare(b.time));

// Reminders that came due after `since` and up to `now`. `day` is today's record, holding dismissals and snoozes.
export function due(list, day, since, now) {
  const from = Math.max(+since, +now - GRACE * 60000), hit = t => t > from && t <= +now;
  return sorted(list).filter(r => {
    if (!r.on || day?.ack?.[r.id]) return false;
    const snooze = day?.snooze?.[r.id];
    return snooze ? hit(snooze) : r.days.includes(now.getDay()) && hit(+at(r.time, now));
  });
}

// A calendar file, so a phone's own calendar can ring even when the app is closed.
const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const text = s => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ');
export function toCalendar(list, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HealthPlus//Reminders//EN'];
  for (const r of sorted(list).filter(r => r.on && r.days.length)) {
    const first = new Date(now);
    while (!r.days.includes(first.getDay())) first.setDate(first.getDate() + 1);
    const start = iso(first).replaceAll('-', '') + 'T' + r.time.replace(':', '') + '00';
    lines.push('BEGIN:VEVENT', `UID:${r.id}@healthplus`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${start}`, 'DURATION:PT15M',
      `RRULE:FREQ=WEEKLY;BYDAY=${r.days.map(d => CODES[d]).join(',')}`, `SUMMARY:HealthPlus: ${text(r.label)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(r.label)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}
