// Which of a person's reminders fall in this minute, in their own time zone.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEALS = ['breakfast', 'morning', 'lunch', 'afternoon', 'dinner', 'bedtime'];

export function dueNow(plan, zone, now) {
  if (!plan?.alarms || !plan.reminders) return [];
  let p;
  try {
    p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'long', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  } catch { return []; }
  const date = `${p.year}-${p.month}-${p.day}`, time = `${p.hour}:${p.minute}`, day = plan.days?.[date] || {}, minute = Math.floor(+now / 60000);
  const done = id => day.ack?.[id] || (MEALS.includes(id) && day.eaten?.[id]) || (id === 'water' && day.water >= 8) || (id === 'weigh' && plan.weights?.[date])
    || (id === 'workout' && Object.values(day.sets?.[p.weekday] || {}).some(Boolean));
  return Object.entries(plan.reminders).filter(([id, r]) => {
    if (!r?.on || done(id)) return false;
    const snooze = day.snooze?.[id];
    return snooze ? Math.floor(snooze / 60000) === minute : r.time === time && r.days?.includes(DAYS.indexOf(p.weekday));
  }).map(([id, r]) => ({ id, label: String(r.label).slice(0, 60), date }));
}
