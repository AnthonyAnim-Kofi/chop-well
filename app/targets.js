// Dates, calorie and weight goals. No page code here, so it can be tested on its own.
export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const gap = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const logs = weights => Object.entries(weights).sort((a, b) => (a[0] < b[0] ? -1 : 1));

export function targets(p, weights) {
  if (!p) return null;
  const h = p.cm / 100, l = logs(weights), w = l.length ? l.at(-1)[1] : p.kg, start = l.length ? l[0][1] : p.kg;
  const bmi = w / h / h, lo = 18.5 * h * h, hi = 24.9 * h * h;
  // First goal: reach a healthy BMI, or gain 2 kg if already there. Never past the healthy range.
  let first = Math.ceil(lo);
  if (start >= lo) first = Math.ceil(start + 2);
  first = Math.min(first, Math.floor(hi));
  const second = Math.min(first + 2, Math.floor(hi)), goal = w >= first ? second : first, gain = w < goal;
  // Mifflin-St Jeor x activity, plus 400 kcal while gaining
  const kcal = s => Math.round(((10 * w + 6.25 * p.cm - 5 * p.age + s) * p.act + (gain ? 400 : 0) + (p.extra || 0)) / 100) * 100;
  const F = kcal(-161), M = kcal(5);
  const c = p.sex === 'f' ? [F, F + 100] : p.sex === 'm' ? [M, M + 100] : [F, M];
  return { w, bmi, lo, goal, gain, c, protein: [Math.round(w * 1.35 / 5) * 5, Math.round(w * 1.6 / 5) * 5] };
}

// What the weigh-ins of the last two to five weeks say: 'losing', 'steady', 'maxed' or null
export function trend(p, weights) {
  const l = logs(weights), t = targets(p, weights);
  if (!t || l.length < 2) return null;
  const last = l.at(-1), past = l.filter(x => { const g = gap(x[0], last[0]); return g >= 14 && g <= 35; }).pop();
  if (!past) return null;
  if (last[1] < past[1] - .5) return { kind: 'losing', since: past[0], by: past[1] - last[1] };
  if (t.gain && last[1] < past[1] + .1 && (p.stepped || '') < last[0]) return { kind: (p.extra || 0) < 300 ? 'steady' : 'maxed', since: past[0] };
  return null;
}

export function checkProfile({ kg, cm, age }) {
  if (!(kg >= 25 && kg <= 250)) return 'Enter your weight in kilograms, between 25 and 250.';
  if (!(cm >= 120 && cm <= 220)) return 'Enter your height in centimetres, such as 165.';
  if (!(age >= 1 && age <= 100)) return 'Enter your age in years.';
  if (age < 18) return 'These targets use adult ranges, so they do not apply under 18. A doctor or dietitian can set the right ones.';
  if (kg / (cm / 100) ** 2 >= 24.9) return 'Your BMI is already at or above the top of the healthy range, so this app will not set a weight-gain goal.';
  return '';
}
