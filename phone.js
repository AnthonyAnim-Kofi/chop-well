// The link to the Android app. On the website `inApp` is false and nothing here runs.
const link = globalThis.HealthPlusPhone;
export const inApp = !!link;
export let state = { notifications: true, exact: true, fullScreen: true };
export const send = message => link?.postMessage(JSON.stringify(message));

export function listen(heard) {
  if (!link) return;
  link.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type !== 'phone') return;
    state = m;
    heard(m);
  };
  send({ type: 'hello' });
}

// What the phone needs to ring by itself. Sent only when something changed.
let last = '', timer;
export function setAlarms(plan) {
  if (!link) return;
  const text = JSON.stringify({ type: 'alarms', ...plan });
  if (text === last) return;
  last = text;
  clearTimeout(timer);
  timer = setTimeout(() => link.postMessage(text), 250);
}

// Puts answers given on the phone's alarm into the plan. Returns the time of the newest one.
export function takeAnswers(plan, answers, isMeal) {
  let upTo = 0;
  for (const { id, how, date, until, at } of answers) {
    upTo = Math.max(upTo, at);
    const day = plan.days[date] = { eaten: {}, swap: {}, sets: {}, ...plan.days[date] };
    if (how === 'snooze') { day.snooze = { ...day.snooze, [id]: until }; continue; }
    day.ack = { ...day.ack, [id]: true };
    if (how === 'done' && isMeal(id)) day.eaten[id] = true;
    if (how === 'done' && id === 'water') day.water = Math.min(20, (day.water || 0) + 1);
  }
  return upTo;
}
