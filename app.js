import { DAYS, MENU, SLOTS, WORKOUTS, KITCHEN, FOODS, GROUPS, GLASSES, FOUR_WEEKS, photoFor, nextMeal } from './data.js';
import { PHOTOS } from './photos.js';
import { figure } from './figures.js';
import { iso, parse, gap, logs, targets, trend, checkProfile } from './targets.js';
import { load, persist, onOtherWindow, toBackup, fromBackup, clean, empty } from './store.js';
import { due, sorted, at, isTime, toCalendar } from './reminders.js';
import * as cloud from './cloud.js';
import * as phone from './phone.js';
import { ANDROID_APP } from './config.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nice = s => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const num = v => parseFloat(String(v).replace(',', '.'));
const fmt = n => n.toLocaleString('en-GB');
const kg = n => Math.round(n * 10) / 10 + ' kg';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>';

const HISTORY = 28; // days shown in the strip
let S = load(), off = 0, plan = null, menuDay = null, menuMode = 'day', group = 'All', today = iso(new Date());

const shownDay = () => { const d = new Date(); d.setDate(d.getDate() + off); return d; };
const record = () => S.days[iso(shownDay())] || {};
const view = () => { const h = location.hash.slice(1); return document.querySelector(`[data-view="${CSS.escape(h)}"]`) ? h : 'today'; };
const tickBtn = (id, act, data, on, label) => `<button class="tick" id="${id}" data-act="${act}" data-id="${esc(data)}" aria-pressed="${!!on}" aria-label="${esc(label)}">${CHECK}</button>`;

const photo = (name, cls = '') => { const k = photoFor(name); return PHOTOS[k] ? `<img class="${cls}" src="photos/${k}.jpg" alt="" loading="lazy">` : `<span class="nophoto ${cls}"></span>`; };
const exercise = name => PHOTOS[photoFor(name)] ? photo(name) : figure(photoFor(name)); // a moving drawing where there is no picture
const eatenOn = k => SLOTS.filter(s => S.days[k]?.eaten?.[s.id]).length;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function celebrate() {
  if (calm()) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  document.body.append(box);
  const colours = ['#f4a340', '#16a36a', '#166534', '#bce9ca', '#ffd9a3'];
  for (let i = 0; i < 36; i++) {
    const c = document.createElement('i'), x = (Math.random() - .5) * innerWidth * .9;
    c.style.background = colours[i % colours.length];
    box.append(c);
    c.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${x * .8}px,${-180 - Math.random() * 220}px) rotate(${x}deg)`, opacity: 1, offset: .4 }, { transform: `translate(${x}px,${innerHeight * .5}px) rotate(${x * 3}deg)`, opacity: 0 }], { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 2400);
}

// ---------- drawing the page ----------
function adviceHtml() {
  const t = targets(S.profile, S.weights), r = trend(S.profile, S.weights);
  let o = '';
  if (t && t.bmi < 18.5) o += `<div class="note"><p><b>Your BMI is ${t.bmi.toFixed(1)}, below the healthy adult range of 18.5 to 24.9.</b> Arrange a routine medical check to rule out an underlying cause.</p></div>`;
  if (r?.kind === 'losing') o += `<div class="note"><p><b>You are down ${kg(r.by)} since ${nice(r.since)}.</b> If you were not expecting that, speak with a healthcare professional.</p></div>`;
  if (r?.kind === 'steady') o += `<div class="note"><p><b>Your weight has held steady since ${nice(r.since)}.</b> Eating about 150 kcal more a day is the next step, such as a second handful of groundnuts.</p><button class="go" data-act="step">Raise my daily target</button></div>`;
  if (r?.kind === 'maxed') o += `<div class="note"><p><b>Your weight is still steady after two increases.</b> Speak with a healthcare professional before adding more.</p></div>`;
  return o;
}

function renderToday(dayName) {
  const x = record(), eaten = x.eaten || {}, total = SLOTS.length, n = eatenOn(iso(shownDay())), t = targets(S.profile, S.weights);
  const next = off === 0 ? nextMeal(eaten, new Date().getHours()) : null;
  $('dayname').textContent = (off === 0 ? 'Today, ' : off === -1 ? 'Yesterday, ' : '') + dayName + ' ' + nice(iso(shownDay()));
  $('title').textContent = off === 0 && !n ? (S.name ? `Hello, ${S.name}!` : 'Let’s fuel your day') : n === total ? 'All meals eaten. Well done!' : n ? `${n} of ${total} meals eaten` : 'No meals ticked';
  $('lead').textContent = t ? 'Eat better. Train smarter. Live healthier.' : 'Tick each meal as you eat it. Add your measurements to get daily goals.';
  $('facts').innerHTML = t ? [
    ['M4 20h16M6 20V9h12v11M9 9a3 3 0 0 1 6 0M12 13v-2', kg(t.w), 'current weight'],
    ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 12h.01', t.gain ? kg(t.goal) : kg(t.w), t.gain ? 'next goal' : 'goal reached, hold steady'],
    ['M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3 0-6 2-10Z', t.c[0] === t.c[1] ? fmt(t.c[0]) : fmt(t.c[0]) + '–' + fmt(t.c[1]), 'kcal a day', 'sun'],
    ['M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11Z', t.protein.join('–') + ' g', 'protein a day', 'sun'],
  ].map(([d, big, label, tone = '']) => `<div class="stat ${tone}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><b class="big">${big}</b><span>${label}</span></div>`).join('') : '';
  const glasses = x.water || 0, parts = [['Meals', n, total], ['Water', Math.min(glasses, GLASSES), GLASSES]];
  if (WORKOUTS[dayName]) parts.push(['Workout sets', setsDone(dayName), setsTotal(dayName)]);
  const pct = Math.round(parts.reduce((sum, [, a, b]) => sum + a / b, 0) / parts.length * 100);
  $('goals').innerHTML = `<div class="dial" style="--p:${pct}%"><b>${pct}%</b></div><div><h2>${off === 0 ? 'Today’s progress' : 'Progress that day'}</h2><ul>${parts.map(([name, a, b]) => `<li class="${a >= b ? 'full' : ''}"><i>${CHECK}</i>${name}<b>${a} of ${b}</b></li>`).join('')}</ul></div>`;
  $('water').innerHTML = `<h2>Water</h2><p><b class="big">${glasses}</b> of ${GLASSES} glasses</p><div class="cups" aria-hidden="true">${Array.from({ length: GLASSES }, (_, i) => `<i class="${i < glasses ? 'on' : ''}"></i>`).join('')}</div><div class="acts"><button class="go" id="water-up" data-act="water" data-n="1">Add a glass</button><button id="water-down" data-act="water" data-n="-1" aria-label="Remove a glass"${glasses ? '' : ' disabled'}>Undo</button></div>`;
  $('setupbtn').textContent = t ? 'Edit targets' : 'Set my targets';
  const strip = $('strip'), keep = strip.childElementCount ? strip.scrollLeft : 1e6;
  strip.innerHTML = Array.from({ length: HISTORY }, (_, i) => i - HISTORY + 1).map(o => {
    const d = new Date(); d.setDate(d.getDate() + o);
    const c = eatenOn(iso(d));
    return `<button id="day${-o}" data-act="day" data-n="${o}" aria-pressed="${o === off}" aria-label="${DAYS[d.getDay()]} ${nice(iso(d))}, ${c} of ${total} eaten"><small>${DAYS[d.getDay()].slice(0, 3)}</small><span class="ring" style="--p:${Math.round(c / total * 100)}%"><b>${d.getDate()}</b></span></button>`;
  }).join('');
  strip.scrollLeft = keep;
  $('advice').innerHTML = adviceHtml();
  $('meals').innerHTML = SLOTS.map(s => {
    const dish = x.swap?.[s.id] || s.dish(dayName), on = !!eaten[s.id], low = s.name.toLowerCase();
    const swap = s.swaps ? `<button class="sm" id="swap-${s.id}" data-act="swap" data-id="${s.id}" aria-label="Swap ${low}">Swap</button>` : '';
    return s.id === next?.id
      ? `<li class="meal next">${photo(dish)}<div><small>${next.late ? 'Not ticked yet' : 'Next up'}, ${s.time === 'Any time' ? low : s.time}</small><b>${esc(dish)}</b><div class="acts"><button class="go" id="eat-${s.id}" data-act="eat" data-id="${s.id}" aria-pressed="false" aria-label="${s.name} eaten">I ate this</button>${swap}</div></div></li>`
      : `<li class="meal${on ? ' done' : ''}">${photo(dish)}<div><small>${s.time}, ${low}</small><b>${esc(dish)}</b>${swap}</div>${tickBtn('eat-' + s.id, 'eat', s.id, on, s.name + ' eaten')}</li>`;
  }).join('');
  const wd = workoutDay(dayName), done = setsDone(wd), all = setsTotal(wd);
  $('also').innerHTML = `<a class="card link" href="#workout"><small>${wd === dayName ? 'Today’s workout' : wd + '’s workout'}</small><b>${WORKOUTS[wd][0]}</b><small>${done} of ${all} sets done</small><span class="bar"><i style="width:${done / all * 100}%"></i></span></a>`
    + `<a class="card link" href="#progress"><small>My progress</small><b>${t ? (t.gain ? kg(t.goal - t.w) + ' to your next goal' : 'Goal reached') : 'Add your first weigh-in'}</b><small>Weigh yourself once a week</small></a>`;
}

function renderMenu() {
  const now = DAYS[new Date().getDay()], day = menuDay || now;
  $('menudays').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i => DAYS[i]).map(k => `<button id="menu-${k}" data-act="menuday" data-id="${k}" aria-pressed="${k === day}" aria-label="${k}">${k.slice(0, 3)}</button>`).join('');
  const week = menuMode === 'week';
  $('tab-day').setAttribute('aria-pressed', !week);
  $('tab-week').setAttribute('aria-pressed', week);
  $('menudays').hidden = $('menucards').hidden = week;
  $('menuweek').hidden = !week;
  $('menuday').textContent = week ? 'Weekly meal plan' : day + (day === now ? ', today' : '');
  $('menuweek').innerHTML = week ? [1, 2, 3, 4, 5, 6, 0].map(i => DAYS[i]).map(k => `<li class="card">${photo(MENU[k][1])}<div><b>${k}${k === now ? ', today' : ''}</b><small>${MENU[k].join('<br>')}</small><button class="sm" id="open-${k}" data-act="menuday" data-id="${k}" aria-label="See ${k}">See ${k}</button></div></li>`).join('') : '';
  $('menucards').innerHTML = ['Breakfast', 'Lunch', 'Snack', 'Dinner'].map((m, i) => `<article class="card">${photo(MENU[day][i])}<div><small>${m}</small><b>${MENU[day][i]}</b></div></article>`).join('');
}

const workoutDay = dayName => plan || (WORKOUTS[dayName] ? dayName : { Tuesday: 'Wednesday', Thursday: 'Friday' }[dayName] || 'Monday');
const setsDone = wd => { const sets = record().sets?.[wd] || {}; return WORKOUTS[wd][1].reduce((n, [, c], i) => n + Array.from({ length: c }, (_, j) => sets[i + '-' + j]).filter(Boolean).length, 0); };
const setsTotal = wd => WORKOUTS[wd][1].reduce((n, m) => n + m[1], 0);

function renderWorkout(dayName) {
  const wd = workoutDay(dayName), [name, moves] = WORKOUTS[wd], sets = record().sets?.[wd] || {}, n = setsDone(wd), all = setsTotal(wd);
  $('wname').textContent = name;
  $('wnote').textContent = dayName === wd ? 'Tap a circle after each set.' : `${dayName} is ${WORKOUTS[dayName] ? 'for ' + WORKOUTS[dayName][0].toLowerCase() : 'a rest day'}. This is the ${wd} session.`;
  $('wpick').innerHTML = Object.keys(WORKOUTS).map(k => `<button id="pick-${k}" data-act="pick" data-id="${k}" aria-pressed="${k === wd}">${k}</button>`).join('');
  $('wbar').style.width = n / all * 100 + '%';
  $('wcount').textContent = n === all ? 'All sets done. Great work!' : `${n} of ${all} sets done`;
  $('wfig').innerHTML = exercise(moves[0][0]);
  $('wstart').textContent = n === 0 ? 'Start workout' : n === all ? 'Done for today' : 'Continue workout';
  $('wstart').disabled = n === all;
  $('moves').innerHTML = moves.map(([m, count, reps], i) => `<li class="card">${exercise(m)}<div><b>${m}</b><small>${count} × ${reps}</small><span class="sets">${Array.from({ length: count }, (_, j) => tickBtn(`set-${i}-${j}`, 'set', `${wd}|${i}-${j}`, sets[i + '-' + j], `${m} set ${j + 1} done`)).join('')}</span></div></li>`).join('');
}

function renderProgress() {
  const l = logs(S.weights), t = targets(S.profile, S.weights), week = l.length ? Math.min(4, Math.floor(gap(l[0][0], today) / 7) + 1) : 0;
  $('w-date').max = today;
  const start = l.length ? l[0][1] : t?.w, done = t ? (t.gain ? Math.max(0, Math.min(1, (t.w - start) / (t.goal - start))) : 1) : 0;
  $('ptitle').textContent = !t ? 'Watch yourself grow' : t.gain ? `${kg(t.goal - t.w)} to your next goal` : 'Goal reached. Hold steady';
  $('pbar').style.width = done * 100 + '%';
  $('pnote').textContent = !t ? 'Set your targets on the Dashboard to see your goal here.' : t.gain ? `Started at ${kg(start)}, now ${kg(t.w)}, aiming for ${kg(t.goal)}` : `Now ${kg(t.w)}`;
  const days = Object.values(S.days), meals = days.reduce((c, d) => c + Object.values(d.eaten || {}).filter(Boolean).length, 0);
  const sessions = days.reduce((c, d) => c + Object.keys(WORKOUTS).filter(k => Object.values(d.sets?.[k] || {}).filter(Boolean).length >= setsTotal(k)).length, 0);
  const moved = l.length ? Math.round((l.at(-1)[1] - l[0][1]) * 10) / 10 : 0;
  $('summary').innerHTML = [[t ? t.bmi.toFixed(1) : '–', t ? (t.bmi < 18.5 ? 'BMI, below the healthy range' : 'BMI, in the healthy range') : 'BMI, needs your height'], [(moved > 0 ? '+' : moved < 0 ? '−' : '') + kg(Math.abs(moved)), 'since you started'], [meals, 'meals eaten'], [sessions, 'workouts finished']].map(([big, label]) => `<div class="stat"><b class="big">${big}</b><span>${label}</span></div>`).join('');
  $('four').innerHTML = FOUR_WEEKS.map((f, i) => `<li class="row"><span class="big" style="width:26px">${i + 1}</span><div>${f}${i + 1 === week ? '<small><b>You are here</b></small>' : ''}</div></li>`).join('');
  $('log').innerHTML = l.slice().reverse().map(([k, w]) => `<li class="row"><div><b>${kg(w)}</b><small>${nice(k)}</small></div><button class="sm" data-act="del" data-id="${k}" aria-label="Delete ${nice(k)}">Delete</button></li>`).join('');
  $('calc').innerHTML = t ? `<h3>How your targets are worked out</h3><p>Calories use the Mifflin-St Jeor formula times your activity level${t.gain ? ', plus 400 kcal for gaining' : ''}${S.profile.extra ? `, plus the ${S.profile.extra} kcal you added` : ''}. Protein is about 1.35 to 1.6 g per kg. A healthy BMI at your height starts at ${kg(t.lo)}. ${t.gain ? `At about 0.25 kg a week, ${kg(t.goal)} is roughly ${Math.ceil((t.goal - t.w) / .25)} weeks away.` : ''}</p>` : '';
  drawChart(l, t);
}

function drawChart(l, t) {
  const svg = $('chart'), W = svg.clientWidth, H = 230;
  if (!W) return;
  svg.onpointermove = svg.onpointerleave = null;
  if (!l.length) {
    svg.innerHTML = `<rect width="${W}" height="${H}" rx="14" fill="var(--mint)"/><text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="var(--ink)" font-size="16">Your first weigh-in starts the line</text>`;
    $('tip').textContent = '';
    return;
  }
  const ys = l.map(p => p[1]).concat(t?.gain ? [t.goal] : []), a = Math.floor(Math.min(...ys) - 1), b = Math.ceil(Math.max(...ys) + 1);
  const from = l[0][0], span = Math.max(28, gap(from, l.at(-1)[0])), step = Math.max(1, Math.ceil((b - a) / 5));
  const X = k => 36 + (W - 52) * gap(from, k) / span, Y = w => 16 + (H - 46) * (b - w) / (b - a);
  const end = parse(from); end.setDate(end.getDate() + span);
  let g = '';
  for (let i = a; i <= b; i += step) g += `<path d="M36 ${Y(i)}H${W}" stroke="var(--line)"/><text x="0" y="${Y(i) + 5}" font-size="13" fill="var(--soft)">${i}</text>`;
  if (t?.gain) g += `<path d="M36 ${Y(t.goal)}H${W}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 5"/><text x="${W - 4}" y="${Y(t.goal) - 7}" text-anchor="end" font-size="14" font-weight="800" fill="var(--ink)">Goal ${kg(t.goal)}</text>`;
  svg.innerHTML = g + `<text x="36" y="${H - 4}" font-size="13" fill="var(--soft)">${nice(from)}</text><text x="${W}" y="${H - 4}" text-anchor="end" font-size="13" fill="var(--soft)">${nice(iso(end))}</text><path d="M${l.map(p => X(p[0]) + ' ' + Y(p[1])).join('L')}" fill="none" stroke="var(--go)" stroke-width="2" stroke-linejoin="round"/><path d="M${X(l[0][0])} ${H - 30}L${l.map(p => X(p[0]) + ' ' + Y(p[1])).join('L')}L${X(l.at(-1)[0])} ${H - 30}Z" fill="var(--em)" opacity=".13"/>` + l.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="5" fill="var(--go)" stroke="var(--card)" stroke-width="2"/>`).join('') + '<path id="hair" stroke="var(--ink)"/>';
  const show = p => { $('tip').textContent = `${nice(p[0])}: ${kg(p[1])}`; };
  show(l.at(-1));
  svg.onpointermove = e => {
    const x = e.clientX - svg.getBoundingClientRect().left, p = l.reduce((m, q) => Math.abs(X(q[0]) - x) < Math.abs(X(m[0]) - x) ? q : m);
    $('hair').setAttribute('d', `M${X(p[0])} 16V${H - 30}`);
    show(p);
  };
  svg.onpointerleave = () => { $('hair').removeAttribute('d'); show(l.at(-1)); };
}

function renderKitchen() {
  const n = KITCHEN.filter(([item]) => S.shop[item]).length;
  $('kbar').style.width = n / KITCHEN.length * 100 + '%';
  $('kcount').textContent = `${n} of ${KITCHEN.length} in stock`;
  $('shop').innerHTML = KITCHEN.map(([item, why], i) => `<li><button id="shop-${i}" data-act="shop" data-id="${esc(item)}" aria-pressed="${!!S.shop[item]}">${photo(item)}<i>${CHECK}</i><b>${item}</b><small>${why}</small></button></li>`).join('');
}

function renderFoods() {
  const q = $('foodq').value.trim().toLowerCase(), list = FOODS.filter(([name, g]) => (group === 'All' || g === group) && name.toLowerCase().includes(q));
  $('foodgroups').innerHTML = GROUPS.map((g, i) => `<button id="group-${i}" data-act="group" data-id="${g}" aria-pressed="${g === group}">${g}</button>`).join('');
  $('foodlist').innerHTML = list.map(([name, , kcal, protein, pic]) => `<li class="card"><img src="photos/${pic}.jpg" alt="" loading="lazy"><b>${name}</b><small>${kcal} kcal, ${protein} g protein</small></li>`).join('');
  $('nofood').hidden = !!list.length;
}

// ---------- reminders ----------
const DAY3 = DAYS.map(d => d.slice(0, 3));
const isMeal = id => SLOTS.some(s => s.id === id);
function isDone(id) {
  const x = S.days[today] || {}, day = DAYS[new Date().getDay()];
  if (isMeal(id)) return !!x.eaten?.[id];
  if (id === 'water') return (x.water || 0) >= GLASSES;
  if (id === 'weigh') return !!S.weights[today];
  if (id === 'workout') return !!WORKOUTS[day] && Object.values(x.sets?.[day] || {}).filter(Boolean).length >= setsTotal(day);
  return !!x.ack?.[id];
}
const detail = r => isMeal(r.id) ? S.days[today]?.swap?.[r.id] || SLOTS.find(s => s.id === r.id).dish(DAYS[new Date().getDay()]) : r.id === 'workout' ? WORKOUTS[DAYS[new Date().getDay()]]?.[0] || 'Time to train' : r.id === 'weigh' ? 'Same time, similar conditions' : r.id === 'water' ? 'Keep your glass close' : 'Your reminder';
const daysText = d => d.length === 7 ? 'Every day' : d.length ? d.map(i => DAY3[i]).join(', ') : 'No days chosen';
const allowed = () => 'Notification' in window && Notification.permission === 'granted';

function renderAlerts() {
  const now = new Date(), list = sorted(S.reminders), next = list.find(r => r.on && r.days.includes(now.getDay()) && at(r.time, now) > now && !isDone(r.id));
  $('alead').textContent = !S.alarms ? 'Turn alarms on to be reminded about meals, water, workouts and weigh-ins.' : next ? `Next: ${next.label}, ${at(next.time, now).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}.` : 'Nothing else today.';
  $('alarms').setAttribute('aria-checked', S.alarms);
  const ready = phone.state.notifications && phone.state.exact && phone.state.fullScreen;
  $('anote').textContent = !S.alarms ? '' : phone.inApp ? (ready ? '' : !phone.state.notifications ? 'Allow notifications so your alarms can ring.' : !phone.state.exact ? 'Allow alarms and reminders so they ring on time.' : 'Allow full-screen alarms so they show on the lock screen.')
    : allowed() ? '' : !('Notification' in window) ? 'On iPhone, install the app to get notifications. Until then, alarms ring only while it is open.' : Notification.permission === 'denied' ? 'Notifications are blocked in your browser settings, so alarms ring only while the app is open.' : 'Tap Test the alarm to allow notifications on this device.';
  $('allow').hidden = !(phone.inApp && S.alarms && !ready);
  $('alist').innerHTML = list.map(r => {
    const todayOn = r.on && r.days.includes(now.getDay()), done = isDone(r.id), state = !todayOn ? '' : done ? 'Done' : at(r.time, now) > now ? r === next ? 'Next' : 'Later' : 'Missed';
    return `<li class="card${r.on ? '' : ' off'}"><input type="time" value="${r.time}" data-time="${r.id}" aria-label="Time for ${esc(r.label)}"><div><b>${esc(r.label)}</b><small>${daysText(r.days)}${state ? ` · <em class="${state.toLowerCase()}">${state}</em>` : ''}</small></div>${r.id.startsWith('my-') ? `<button class="sm" data-act="unremind" data-id="${r.id}" aria-label="Delete ${esc(r.label)}">Delete</button>` : ''}<button class="switch" role="switch" id="on-${r.id}" data-act="remind" data-id="${r.id}" aria-checked="${r.on}" aria-label="${esc(r.label)}"><i></i></button></li>`;
  }).join('');
  if (!$('a-days').childElementCount) $('a-days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" value="${i}" checked><span>${DAY3[i]}</span></label>`).join('');
  $('closedhead').textContent = phone.inApp ? 'Real alarms' : 'When the app is closed';
  $('calbtn').hidden = phone.inApp;
  $('closednote').textContent = phone.inApp ? 'HealthPlus rings like your clock, with your phone’s alarm sound, even when it is closed or your phone is locked. Change a time above and the alarm moves with it.' : cloud.canPush() ? 'You are signed in, so notifications also reach this device when the app is closed. For a real alarm, ' + (ANDROID_APP ? 'use the Android app or your calendar.' : 'add your reminders to your calendar.') : 'Browsers pause a closed app. For a real alarm, ' + (ANDROID_APP ? 'use the Android app or ' : '') + 'add your reminders to your phone’s calendar.';
  $('testbtn').textContent = phone.inApp ? 'Test in 10 seconds' : 'Test the alarm';
}

let ringing = null, bell;
const tagOf = id => `${today}-${id}`;
const worker = async message => (await navigator.serviceWorker?.getRegistration())?.active?.postMessage(message);
function ring(r) {
  if (ringing === r.id) return;
  ringing = r.id;
  $('atime').textContent = new Date().toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
  $('al').textContent = r.label;
  $('as').textContent = r.test ? 'This is how an alarm looks and sounds' : detail(r);
  $('apic').innerHTML = isMeal(r.id) ? photo(detail(r)) : '<svg class="mark" aria-hidden="true"><use href="#mark"/></svg>';
  $('adone').textContent = r.test ? 'Got it' : isMeal(r.id) ? 'I ate this' : r.id === 'water' ? 'Add a glass' : ['workout', 'weigh'].includes(r.id) ? 'Open' : 'Done';
  if (!$('alarm').open) $('alarm').showModal();
  clearInterval(bell);
  let left = 30; // about a minute
  const f = () => { if (!left--) return clearInterval(bell); chime(); };
  f();
  bell = setInterval(f, 2000);
}
function hush() {
  clearInterval(bell);
  navigator.vibrate?.(0);
  if (ringing) worker({ stop: ringing === 'test' ? 'test' : tagOf(ringing) });
  ringing = null;
  if ($('alarm').open) $('alarm').close();
}
// The service worker shows it, so it can keep ringing if this page is paused.
async function notify(r) {
  if (allowed()) worker({ alarm: { id: r.id, label: r.label, body: r.test ? 'Notifications are working.' : detail(r), tag: r.test ? 'test' : tagOf(r.id) } });
}
const later = [];
const CHECKED = 'healthplus-checked';
function checkAlarms() {
  const now = new Date();
  let since = now - 1;
  try { since = +localStorage.getItem(CHECKED) || since; localStorage.setItem(CHECKED, +now); } catch {} // shared by open tabs, so only one of them rings
  if (!S.alarms || phone.inApp) return; // the Android app rings by itself
  for (const r of due(S.reminders, S.days[today], since, now)) {
    if (isDone(r.id)) continue;
    if (document.hidden) notify(r);
    if (r.id !== ringing && !later.some(l => l.id === r.id)) later.push(r);
  }
  if (!ringing && later.length) ring(later.shift());
}
// Keeps the Android app's alarms the same as the reminders here.
function tellPhone() {
  if (!phone.inApp) return;
  const x = S.days[today] || {};
  phone.setAlarms({
    on: S.alarms,
    list: Object.entries(S.reminders).filter(([, r]) => r.on && r.days.length).map(([id, r]) => ({ id, label: r.label, time: r.time, days: r.days,
      texts: DAYS.map((d, i) => isMeal(id) ? (i === new Date().getDay() && x.swap?.[id]) || SLOTS.find(s => s.id === id).dish(d) : id === 'workout' ? WORKOUTS[d]?.[0] || 'Time to train' : id === 'weigh' ? 'Same time, similar conditions' : id === 'water' ? 'Keep your glass close' : 'Your reminder') })),
    today: { date: today, done: Object.keys(S.reminders).filter(id => isDone(id) || x.ack?.[id]), snooze: x.snooze || {} },
  });
}
function heardFromPhone(m) {
  if (m.answers?.length) {
    let upTo;
    change(s => { upTo = phone.takeAnswers(s, m.answers, isMeal); });
    phone.send({ type: 'taken', upTo });
  }
  if (m.open === 'workout') location.hash = 'workout';
  if (m.open === 'weigh') location.hash = 'progress';
  if (view() === 'alerts') renderAlerts();
}

// Another device, or a tick on this one, may have answered the alarm.
function settleAlarm() {
  const x = S.days[today] || {};
  if (ringing && ringing !== 'test' && (isDone(ringing) || x.ack?.[ringing] || x.snooze?.[ringing] > Date.now())) { hush(); if (later.length) ring(later.shift()); }
}
const changeToday = f => change(s => { f(s.days[today] = { eaten: {}, swap: {}, sets: {}, ...s.days[today] }); });
function answer(id, how) {
  if (!id || id === 'test') return hush();
  worker({ stop: tagOf(id) });
  if (how === 'snooze') changeToday(x => { x.snooze = { ...x.snooze, [id]: Date.now() + 600000 }; });
  else changeToday(x => {
    x.ack = { ...x.ack, [id]: true };
    if (how === 'done' && isMeal(id)) x.eaten[id] = true;
    if (how === 'done' && id === 'water') x.water = Math.min(20, (x.water || 0) + 1);
  });
  if (how === 'done' && id === 'workout') location.hash = 'workout';
  if (how === 'done' && id === 'weigh') location.hash = 'progress';
}

function renderFaces() {
  document.querySelectorAll('[data-face]').forEach(e => { e.innerHTML = S.photo ? `<img src="${S.photo}" alt="">` : esc((S.name || 'H')[0].toUpperCase()); });
  $('bell').classList.toggle('live', S.alarms);
}

// ---------- account ----------
let syncText = '';
function renderAccount() {
  const u = cloud.me();
  $('account').hidden = !cloud.enabled;
  $('account').innerHTML = u ? `<h2>Account</h2><p>Signed in as <b>${esc(u.email)}</b></p><p class="soft" id="syncnote" role="status">${esc(syncText)}</p><div class="acts"><button data-act="signout">Sign out</button><button data-act="askerase">Delete account</button></div>`
    : '<h2>Account</h2><p>Sign in to keep your plan, photo and alarms in step on all your devices.</p><div class="acts"><button class="go" data-act="auth" data-id="up">Create account</button><button data-act="auth" data-id="in">Sign in</button></div>';
  $('where').textContent = u ? 'Your plan is saved to your account and on this device.' : 'Your plan is kept on this device only. Save a backup to move it to another one.';
}
const AUTH = {
  in: ['Welcome back!', 'Sign in to continue your journey.', 'Sign in', [['up', 'Create an account'], ...(cloud.canEmail ? [['lost', 'Forgot password?']] : [])]],
  up: ['Create account', 'Your measurements, meals, reminders and photo are stored online so your devices can share them. You can delete them at any time.' + (cloud.canEmail ? '' : ' Keep your password safe: it cannot be reset by email.'), 'Create account', [['in', 'I already have an account']]],
  lost: ['Reset your password', 'We will email you a link. Open it on this device.', 'Send the link', [['in', 'Back to sign in']]],
  new: ['Choose a new password', 'Use at least 8 characters.', 'Save password', []],
};
let authMode = 'in';

// ---------- first visit: account or guest, then name and details ----------
let onboarding = false;
const isNew = () => !S.seen && !S.profile && !Object.keys(S.days).length && !Object.keys(S.weights).length;
function setOnboarding(on) { onboarding = on; document.body.classList.toggle('onboard', on); }
function welcome() {
  setOnboarding(true);
  if (!document.querySelector('dialog[open]')) $('welcome').showModal();
}
function details() { ACT.setup(); }
async function afterSignIn() {
  await new Promise(r => setTimeout(r, 60)); // the account code reports the sign-in just after it happens
  await cloud.sync();
  for (const id of ['auth', 'welcome']) if ($(id).open) $(id).close();
  if (!S.profile && !$('setup').open) return details();
  if (onboarding) finish();
  toast('You are signed in.');
}
function finish() { setOnboarding(false); if (!S.seen) change(s => { s.seen = true; }); }
function showAuth(mode) {
  authMode = mode;
  const [title, sub, go, links] = AUTH[mode];
  $('ah').textContent = title; $('asub').textContent = sub; $('u-go').textContent = go; $('u-go').disabled = false;
  $('u-mail').hidden = $('u-email').disabled = mode === 'new';
  $('u-word').hidden = $('u-pass').disabled = mode === 'lost';
  $('u-pass').value = '';
  $('u-pass').autocomplete = mode === 'in' ? 'current-password' : 'new-password';
  $('u-links').innerHTML = links.map(([m, label]) => `<button type="button" class="plain" data-act="auth" data-id="${m}">${label}</button>`).join('');
  showError('u-err', '');
  if ($('welcome').open) $('welcome').close();
  if (!$('auth').open) $('auth').showModal();
}
const REASONS = { invalid_credentials: 'That email and password do not match.', email_not_confirmed: 'Open the link we emailed you first, then sign in.', user_already_exists: 'That email already has an account. Sign in instead.', weak_password: 'Choose a longer or less common password.', same_password: 'Choose a password you have not used before.', over_email_send_rate_limit: 'Too many emails sent. Wait a few minutes and try again.' };
const reason = e => REASONS[e.code] || (navigator.onLine ? 'That did not work. Please try again.' : 'You are offline. Connect to the internet and try again.');

function renderMore() {
  const t = targets(S.profile, S.weights);
  $('me').innerHTML = `<div class="face" data-face aria-hidden="true"></div><h2>${esc(S.name || 'Your profile')}</h2>`
    + (t ? `<div class="facts"><div class="stat"><b class="big">${kg(t.w)}</b><span>current</span></div><div class="stat"><b class="big">${kg(t.gain ? t.goal : t.w)}</b><span>${t.gain ? 'next goal' : 'holding steady'}</span></div></div>` : '<p>Add your measurements to get daily goals.</p>');
  $('meedit').textContent = t ? 'Edit profile' : 'Set up my profile';
  $('photobtn').textContent = S.photo ? 'Change photo' : 'Add a photo';
  $('nophoto').hidden = !S.photo;
  renderAccount();
}

function render() {
  const v = view(), dayName = DAYS[shownDay().getDay()];
  document.querySelectorAll('[data-view]').forEach(e => { e.hidden = e.dataset.view !== v; });
  document.querySelectorAll('nav a').forEach(a => a.hash.slice(1) === v || (a.hash === '#more' && innerWidth < 900 && ['foods', 'kitchen', 'alerts'].includes(v)) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.querySelectorAll('[data-head]').forEach(e => { e.hidden = e.dataset.head !== v; });
  document.body.dataset.v = v;
  ({ today: renderToday, menu: renderMenu, workout: renderWorkout, progress: renderProgress, kitchen: renderKitchen, foods: renderFoods, alerts: renderAlerts, more: renderMore })[v](dayName);
  document.querySelector('nav').style.setProperty('--i', Math.max(0, ['today', 'menu', 'workout', 'progress'].indexOf(v)) + (['foods', 'kitchen', 'alerts', 'more'].includes(v) ? 4 : 0));
  renderFaces();
  settleAlarm();
  tellPhone();
}

// ---------- saving ----------
let toastTimer;
function toast(message, undo) {
  clearTimeout(toastTimer);
  const t = $('toast');
  t.textContent = message;
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.onclick = () => { t.hidden = true; undo(); };
    t.append(b);
  }
  t.hidden = false;
  toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
}

// Applies a change to a copy. Returns a function that puts back what it replaced.
function change(f) {
  $('toast').hidden = true; // an older Undo would also throw away this change
  const before = S, next = structuredClone(S);
  f(next);
  S = next;
  $('status').hidden = persist(S);
  $('status').textContent = 'This browser is not letting the app save. Changes will be lost when you close it.';
  render();
  cloud.queue();
  return () => change(s => Object.assign(s, structuredClone(before)));
}
function changeDay(f) {
  const k = iso(shownDay());
  return change(s => { f(s.days[k] = { eaten: {}, swap: {}, sets: {}, ...s.days[k] }); });
}
const flip = (o, k) => { if (o[k]) delete o[k]; else o[k] = true; };

// ---------- rest timer ----------
let ticking, audio;
function ding() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = 880;
  g.gain.setValueAtTime(.25, t);
  g.gain.exponentialRampToValueAtTime(.001, t + .7);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + .7);
}
function chime() {
  navigator.vibrate?.([500, 150, 500]);
  if (!audio) return;
  audio.resume();
  [880, 1175, 880, 1175].forEach((pitch, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .22;
    o.type = 'triangle'; o.frequency.value = pitch;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + .21);
  });
}
// Browsers allow sound only after a tap, so get ready on the first one.
addEventListener('pointerdown', () => { try { audio ??= new AudioContext(); audio.resume(); } catch {} });
function startTimer(seconds) {
  clearInterval(ticking);
  $('rest').hidden = !seconds;
  if (!seconds) return;
  try { audio ??= new AudioContext(); audio.resume(); } catch {}
  const end = Date.now() + seconds * 1000;
  const f = () => {
    const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    $('clock').textContent = s ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'Go! Next set';
    if (!s) { clearInterval(ticking); ding(); ticking = setTimeout(() => { $('rest').hidden = true; }, 4000); }
  };
  ticking = setInterval(f, 250);
  f();
}

// ---------- buttons ----------
let installPrompt;
async function saveFile(file, message) {
  if (phone.inApp) return phone.send({ type: 'file', name: file.name, mime: file.type, text: await file.text() });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(message);
}
const ACT = {
  day(b) { off = +b.dataset.n; plan = null; render(); },
  menuday(b) { menuDay = b.dataset.id; menuMode = 'day'; render(); },
  menumode(b) { menuMode = b.dataset.id; render(); },
  group(b) { group = b.dataset.id; render(); },
  water(b) { changeDay(x => { x.water = Math.max(0, Math.min(20, (x.water || 0) + +b.dataset.n)); }); if (+b.dataset.n > 0 && record().water === GLASSES) celebrate(); },
  startworkout() {
    const next = document.querySelector('#moves .tick[aria-pressed=false]');
    next?.closest('li').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    next?.focus({ preventScroll: true });
  },
  async alarms() {
    const on = !S.alarms;
    try { audio ??= new AudioContext(); audio.resume(); localStorage.setItem(CHECKED, Date.now()); } catch {}
    if (on && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    change(s => { s.alarms = on; });
    if (on && phone.inApp) phone.send({ type: 'permissions' });
    if (on) cloud.startPush().catch(e => console.warn('push', e));
  },
  allow() { phone.send({ type: 'permissions' }); },
  async testalarm() {
    if (phone.inApp) {
      phone.send({ type: 'permissions' });
      phone.send({ type: 'test' });
      return toast('Lock your phone now. The alarm rings in 10 seconds.');
    }
    try { audio ??= new AudioContext(); audio.resume(); } catch {}
    if ('Notification' in window && Notification.permission === 'default') { await Notification.requestPermission(); render(); cloud.startPush().catch(() => {}); }
    const r = { id: 'test', test: true, label: 'Test alarm' };
    ring(r); notify(r);
  },
  remind(b) { change(s => { s.reminders[b.dataset.id].on = !s.reminders[b.dataset.id].on; }); },
  unremind(b) { toast('Reminder deleted.', change(s => { delete s.reminders[b.dataset.id]; })); },
  calendar() {
    saveFile(new File([toCalendar(S.reminders)], 'healthplus-reminders.ics', { type: 'text/calendar' }), 'Open the downloaded file to add your reminders.');
  },
  alarmdone() { answer(ringing, 'done'); },
  alarmoff() { answer(ringing, 'off'); },
  snooze() { answer(ringing, 'snooze'); },
  photo() { $('photofile').click(); },
  nophoto() { toast('Photo removed.', change(s => { s.photo = ''; })); },
  auth(b) { showAuth(b.dataset.id); },
  closeauth() { $('auth').close(); },
  async signout() {
    try { await cloud.signOut(); toast('Signed out. Your plan is safe in your account.'); welcome(); } catch { toast('Your latest changes have not synced yet. Connect to the internet, then sign out.'); }
  },
  askerase() { $('erase').showModal(); },
  keep() { $('erase').close(); },
  async erase() {
    $('erase').close();
    try { await cloud.deleteAccount(); toast('Your account has been deleted.'); } catch { toast('Your account could not be deleted. Check your connection and try again.'); }
  },
  guest() { $('welcome').close(); details(); },
  eat(b) {
    changeDay(x => flip(x.eaten, b.dataset.id));
    if (record().eaten[b.dataset.id]) {
      navigator.vibrate?.(20);
      if (eatenOn(iso(shownDay())) === SLOTS.length) celebrate();
    }
  },
  swap(b) {
    const s = SLOTS.find(s => s.id === b.dataset.id), now = record().swap?.[s.id] || s.dish(DAYS[shownDay().getDay()]);
    changeDay(x => { x.swap[s.id] = s.swaps[(s.swaps.indexOf(now) + 1) % s.swaps.length]; });
  },
  pick(b) { plan = b.dataset.id; render(); },
  set(b) {
    const [w, k] = b.dataset.id.split('|');
    changeDay(x => flip(x.sets[w] ??= {}, k));
    if (!record().sets[w][k]) return;
    if (setsDone(w) === setsTotal(w)) { startTimer(0); celebrate(); } else startTimer(60);
  },
  shop(b) { change(s => flip(s.shop, b.dataset.id)); },
  clearshop() { toast('Ticks cleared.', change(s => { s.shop = {}; })); },
  del(b) { toast('Weigh-in deleted.', change(s => { delete s.weights[b.dataset.id]; })); },
  step() { toast('Daily target raised by 150 kcal.', change(s => { s.profile.extra = (s.profile.extra || 0) + 150; s.profile.stepped = logs(s.weights).at(-1)[0]; })); },
  setup() {
    const p = S.profile, t = targets(p, S.weights);
    $('setupform').reset();
    $('s-name').value = S.name;
    if (p) { $('s-kg').value = t.w; $('s-cm').value = p.cm; $('s-age').value = p.age; $('s-sex').value = p.sex; $('s-act').value = String(p.act); }
    $('s-sub').textContent = 'This sets your daily goals. ' + (cloud.me() ? 'It is saved to your account.' : 'It stays on this device.');
    $('s-go').textContent = onboarding ? 'Save and continue' : 'Save targets';
    $('s-no').textContent = onboarding ? 'Skip for now' : 'Cancel';
    showError('s-err', '');
    $('setup').showModal();
  },
  close() { $('setup').close(); },
  timer(b) { startTimer(+b.dataset.n); },
  async install() { await installPrompt?.prompt(); installPrompt = null; $('installbtn').hidden = true; },
  backup() { saveFile(new File([toBackup(S)], `healthplus-backup-${today}.json`, { type: 'application/json' }), 'Backup saved to your downloads.'); },
  restore() { $('backupfile').click(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const { id } = b;
  ACT[b.dataset.act](b);
  // Redrawing replaces the button, so give focus back for keyboard users.
  if (id && id !== 'wstart' && !document.querySelector('dialog[open]')) $(id)?.focus({ preventScroll: true });
});

const showError = (id, m) => { $(id).textContent = m; $(id).hidden = !m; };
$('setupform').addEventListener('submit', e => {
  e.preventDefault();
  const p = { kg: num($('s-kg').value), cm: num($('s-cm').value), age: num($('s-age').value) };
  if (p.cm < 3) p.cm = Math.round(p.cm * 1000) / 10; // typed in metres
  const error = checkProfile(p);
  if (error) return showError('s-err', error);
  const t = targets(S.profile, S.weights);
  change(s => {
    s.name = $('s-name').value.trim().slice(0, 40);
    s.profile = { ...s.profile, ...p, sex: $('s-sex').value, act: +$('s-act').value };
    if (!t || t.w !== p.kg) s.weights[today] = p.kg;
  });
  $('setup').close();
  toast('Targets saved.');
});
$('weighform').addEventListener('submit', e => {
  e.preventDefault();
  const w = num($('w-kg').value), d = $('w-date').value || today;
  if (!(w >= 25 && w <= 250)) return showError('w-err', 'Enter a weight between 25 and 250 kg.');
  if (d > today) return showError('w-err', 'Choose today or an earlier date.');
  showError('w-err', '');
  const had = S.weights[d], undo = change(s => { s.weights[d] = Math.round(w * 10) / 10; });
  $('weighform').reset();
  toast(had ? 'Weigh-in updated.' : 'Weigh-in saved.', undo);
});
$('backupfile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = fromBackup(await file.text());
    toast('Backup restored.', change(s => Object.assign(s, data)));
  } catch { toast('That file is not a HealthPlus backup.'); }
});

$('foodq').addEventListener('input', renderFoods);
$('alist').addEventListener('change', e => { const id = e.target.dataset.time; if (id && isTime(e.target.value)) change(s => { s.reminders[id].time = e.target.value; }); });
$('alist').addEventListener('click', e => { if (e.target.dataset.time) try { e.target.showPicker(); } catch {} });
$('alarmform').addEventListener('submit', e => {
  e.preventDefault();
  const label = $('a-label').value.trim(), time = $('a-time').value, days = [...$('a-days').querySelectorAll(':checked')].map(c => +c.value);
  const error = !label ? 'Say what the reminder is for.' : !isTime(time) ? 'Choose a time.' : !days.length ? 'Choose at least one day.' : '';
  showError('a-err', error);
  if (error) return;
  toast('Reminder added.', change(s => { s.reminders['my-' + Date.now().toString(36)] = { label, time, days: days.sort(), on: true }; }));
  $('alarmform').reset();
});
$('photofile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    // Crop to a small square: quick to sync, and it drops the location data phones add to photos.
    const im = await createImageBitmap(file), side = Math.min(im.width, im.height), c = document.createElement('canvas');
    c.width = c.height = 320;
    c.getContext('2d').drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, 320, 320);
    toast('Photo updated.', change(s => { s.photo = c.toDataURL('image/jpeg', .85); }));
  } catch { toast('That file could not be opened as a picture. Try a JPG or PNG.'); }
});
$('authform').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('u-email').value.trim(), password = $('u-pass').value;
  $('u-go').disabled = true;
  showError('u-err', '');
  try {
    if (authMode === 'in') await cloud.signIn(email, password);
    if (authMode === 'up' && !(await cloud.signUp(email, password)).session) { showAuth('in'); $('asub').textContent = 'Check your email and open the link we sent, then sign in here.'; return; }
    if (authMode === 'lost') { await cloud.forgot(email); showAuth('in'); $('asub').textContent = 'If that email has an account, a reset link is on its way.'; return; }
    if (authMode === 'new') await cloud.newPassword(password);
    if (authMode === 'new') { $('auth').close(); return toast('Password saved.'); }
    $('u-go').textContent = 'Getting your plan…';
    await afterSignIn();
  } catch (err) { showError('u-err', reason(err)); $('u-go').disabled = false; }
});

// ---------- app lifecycle ----------
$('setup').addEventListener('close', () => { if (onboarding) finish(); });
$('auth').addEventListener('close', () => { if (onboarding && !cloud.me()) welcome(); });
$('alarm').addEventListener('cancel', e => { e.preventDefault(); answer(ringing, 'off'); });
addEventListener('hashchange', () => { off = 0; plan = null; menuDay = null; menuMode = 'day'; render(); scrollTo(0, 0); });
function newDay() { const n = iso(new Date()); if (n !== today) { today = n; off = 0; render(); } }
setInterval(newDay, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) newDay(); });
onOtherWindow(() => { S = load(); render(); });
new ResizeObserver(() => { if (view() === 'progress') drawChart(logs(S.weights), targets(S.profile, S.weights)); }).observe($('chart'));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; $('installbtn').hidden = false; });
addEventListener('appinstalled', () => { $('installbtn').hidden = true; });
const offerApp = !!ANDROID_APP && !phone.inApp && /Android/.test(navigator.userAgent);
$('getapp').hidden = !offerApp;
if (offerApp) $('applink').href = ANDROID_APP;
$('ioshint').hidden = !/iPhone|iPad/.test(navigator.userAgent) || !!navigator.standalone;
navigator.storage?.persist?.(); // ask the browser not to clear the plan when space runs low
navigator.serviceWorker?.register('sw.js').catch(() => {});
render();
$('credits').innerHTML = Object.values(PHOTOS).map(p => p.ai || p.supplied ? `<li>${esc(p.title)}, ${p.ai ? 'made with AI' : 'supplied by the site owner'}</li>` : `<li><a href="${esc(p.page)}" target="_blank" rel="noopener">${esc(p.title)}</a> by ${esc(p.by)}, <a href="${esc(p.licurl)}" target="_blank" rel="noopener">${esc(p.lic)}</a></li>`).join('');
setInterval(checkAlarms, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAlarms(); });
checkAlarms();
phone.listen(heardFromPhone);

// A tapped notification says which reminder it was, by message if the app is open or in the address if not.
const fromNotice = d => {
  if (!d?.id || !Object.hasOwn(S.reminders, d.id)) return;
  if (d.how === 'done' || d.how === 'snooze') answer(d.id, d.how);
  else if (!isDone(d.id) && !S.days[today]?.ack?.[d.id]) ring({ id: d.id, ...S.reminders[d.id] });
};
navigator.serviceWorker?.addEventListener('message', e => fromNotice(e.data));
const asked = new URLSearchParams(location.search);
if (asked.has('reminder')) { fromNotice({ id: asked.get('reminder'), how: asked.get('how') }); history.replaceState(null, '', location.pathname + location.hash); }

document.querySelectorAll('[data-cloud]').forEach(e => { e.hidden = !cloud.enabled; });
if (cloud.enabled) cloud.start({
  read: () => S,
  blank: empty,
  write(plan) { S = clean(plan); $('toast').hidden = true; persist(S); render(); },
  status(text) { syncText = text; if ($('syncnote')) $('syncnote').textContent = text; },
  changed(event) {
    if (event === 'PASSWORD_RECOVERY') showAuth('new');
    if (cloud.me()) { if (onboarding && !$('auth').open && !$('setup').open) afterSignIn(); if (S.alarms) cloud.startPush().catch(() => {}); }
    render();
  },
}).catch(() => {}); // offline before the account code was saved

// First visit: splash, then the choice of account or guest
const begin = () => { if (isNew() && !cloud.me()) welcome(); };
if (document.documentElement.classList.contains('back')) { $('splash').remove(); begin(); }
else {
  const go = () => { if (!$('splash')) return; $('splash').classList.add('gone'); setTimeout(() => $('splash')?.remove(), 500); begin(); };
  $('splash').onclick = go;
  setTimeout(go, calm() ? 1200 : 2600);
}
