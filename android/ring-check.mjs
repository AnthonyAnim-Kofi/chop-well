// Installs the app on an emulator, uses it like a person would, and checks that alarms ring while the phone is locked.
process.on('exit', c => console.log('exit', c));
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PKG = 'app.healthplus.planner', OUT = 'emulator-shots', sleep = ms => new Promise(r => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const adb = (...a) => { const r = spawnSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8, timeout: 180000 }); return (r.stdout || '') + (r.stderr || ''); };
const sh = c => adb('shell', c);
const shot = n => { try { writeFileSync(`${OUT}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 })); } catch { console.log('  no screenshot for', n, '- emulator:', adb('get-state').trim()); } };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : detail); if (!ok) fails++; };
const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await sleep(400); } return false; };
const top = () => sh('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity|ResumedActivity:"');
const ringing = () => /AlarmService/.test(sh(`dumpsys activity services ${PKG}`));
const sounding = () => /usage=USAGE_ALARM/.test(sh('dumpsys audio | grep -A3 -i "state:started"')) || /state:started.*USAGE_ALARM/.test(sh('dumpsys audio').replace(/\r/g, ''));
// The app's own list, trusted only if Android holds that many alarms for it
const alarms = () => {
  const mine = [...sh(`run-as ${PKG} cat shared_prefs/alarms.xml`).split('name="scheduled"')[1]?.split('</set>')[0].matchAll(/<string>([\w-]+)<\/string>/g) || []].map(m => m[1]);
  const held = sh('dumpsys alarm').split('Alarm clock:').length && (sh(`dumpsys alarm | grep -cE "RTC_WAKEUP #.*${PKG}|RTC_WAKEUP.*${PKG}"`).trim() | 0);
  return held >= mine.length ? mine : [`Android holds ${held}, the app expects ${mine.length}`];
};
const asleep = () => /mWakefulness=(Asleep|Dozing)/.test(sh('dumpsys power'));
const locked = () => /(mShowingLockscreen|isKeyguardShowing|mKeyguardShowing|showing)=true/.test(sh('dumpsys window | grep -i keyguard') + sh('dumpsys activity activities | grep -i keyguard'));
async function lock() { sh('input keyevent KEYCODE_SLEEP'); await until(asleep, 8000); await sleep(1500); }
async function wake() { sh('input keyevent KEYCODE_WAKEUP'); await sleep(600); sh('wm dismiss-keyguard'); await sleep(1000); }
function tapText(text) {
  sh('uiautomator dump /sdcard/ui.xml'); const xml = sh('cat /sdcard/ui.xml');
  const m = new RegExp(`text="${text}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i').exec(xml);
  if (!m) return false;
  sh(`input tap ${(+m[1] + +m[3]) / 2 | 0} ${(+m[2] + +m[4]) / 2 | 0}`); return true;
}
// Runs script inside the HealthPlus page of the debug build
let ws, n = 0; const wait = new Map();
const limit = (p, ms) => Promise.race([p, sleep(ms).then(() => undefined)]);
async function connect() {
  ws?.close(); ws = null;
  const pid = sh(`pidof ${PKG}`).trim();
  if (/device .* not found/.test(pid)) { console.log('FAIL the emulator crashed'); process.exit(1); }
  const socket = `webview_devtools_remote_${pid}`;
  if (!pid || !sh('cat /proc/net/unix').includes(socket)) return false;
  adb('forward', 'tcp:9333', `localabstract:${socket}`);
  const tabs = await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(5000) }).then(r => r.json()).catch(e => { console.log('  devtools:', e.cause?.code || e.message); return []; });
  const tab = tabs.find(t => t.url.includes('chop-well'));
  if (!tab) { console.log('  pages:', tabs.map(t => t.url).join() || 'none'); return false; }
  const url = tab.webSocketDebuggerUrl?.replace(/^ws:\/\/[^/]*/, 'ws://127.0.0.1:9333') || `ws://127.0.0.1:9333/devtools/page/${tab.id}`;
  const next = new WebSocket(url);
  const open = await limit(new Promise(r => { next.onopen = () => r(true); next.onerror = e => { console.log('  socket:', e.message || e.error?.message || 'refused', url); r(false); }; }), 8000);
  if (!open) return false;
  next.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m.result); wait.delete(m.id); };
  next.onclose = () => { if (ws === next) ws = null; };
  ws = next;
  return true;
}
async function js(x) {
  for (let tries = 0; tries < 6; tries++) {
    if (!ws && !await connect()) { await sleep(1500); continue; }
    const id = ++n, answer = new Promise(r => wait.set(id, r));
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async()=>{const $=i=>document.getElementById(i),w=t=>new Promise(r=>setTimeout(r,t));${x}})()`, awaitPromise: true, returnByValue: true } }));
    const v = await limit(answer, 15000);
    if (!v) { ws = null; await sleep(800); continue; } // the page was replaced while we waited
    if (v.exceptionDetails) console.log('  page error:', v.exceptionDetails.exception?.description?.slice(0, 200));
    return v.exceptionDetails ? null : v.result?.value;
  }
  return null;
}
async function page() {
  ws?.close(); ws = null;
  const ready = await until(() => js("return document.readyState==='complete'&&!!document.getElementById('meals')?.children.length"), 120000);
  if (!ready) { shot('0-stuck'); console.log(sh('dumpsys activity activities | grep -E "Resumed"'), adb('logcat', '-d').split('\n').filter(l => /healthplus|chromium|AndroidRuntime/i.test(l)).slice(-40).join('\n')); console.log('FAIL the page opens'); process.exit(1); }
}
const plan = () => js("return JSON.parse(localStorage['chop-well'])");
// A reminder for the next minute that is at least 25 seconds away, by the phone's own clock
async function remind(label) {
  const id = await js(`location.hash='alerts';await w(300);const d=new Date(Date.now()+85000);$('a-label').value='${label}';$('a-time').value=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');$('alarmform').requestSubmit();await w(1200);return Object.entries(JSON.parse(localStorage['chop-well']).reminders).find(([,r])=>r.label==='${label}')[0]`);
  return id;
}

console.log(adb('install', '-r', process.argv[2]).trim());
sh('settings put system screen_off_timeout 600000'); sh('locksettings set-disabled false');
adb('logcat', '-c');
const start = () => sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`);
sh('cmd connectivity airplane-mode enable'); await sleep(3000); start(); await page();
check('the very first opening works without internet', await until(() => js("return $('welcome').open&&[...document.images].some(i=>i.naturalWidth>0)"), 15000)); shot('0-no-internet');
sh('cmd connectivity airplane-mode disable'); sh(`am force-stop ${PKG}`);
await until(() => /bytes from|1 received/.test(sh('ping -c 1 -W 3 github.io')), 60000); await sleep(3000);
start(); await page();
console.log('webview', await js('return navigator.userAgent.match(/Chrome\\/\\S+/)[0]'));
check('the page knows it is in the app', await js('return !!window.HealthPlusPhone'));
await until(() => js("return $('welcome').open"), 15000); await sleep(800); shot('1-welcome');
await js("document.querySelector('[data-act=guest]').click();await w(400);$('s-name').value='Ama';$('s-kg').value='55';$('s-cm').value='172';$('s-age').value='25';$('setupform').requestSubmit();await w(600)"); await sleep(800); shot('2-home');
await js("location.hash='alerts';await w(400);$('alarms').click();await w(500)");
check('it asks to send notifications', await until(() => /GrantPermissionsActivity/.test(top()), 20000), top());
check('Allow can be pressed', await until(() => tapText('Allow'), 60000));
await sleep(1200); shot('3-reminders');
check('no permission is missing', await until(() => js("return $('allow').hidden&&$('anote').textContent===''"), 15000), await js("return $('anote').textContent"));
const set = await until(() => { const a = alarms(); return a.includes('lunch') && a.includes('dinner') && a; }, 8000);
check('reminders became phone alarms', set, String(alarms()));

// Keep the built-in reminders well away from the ones tested below
await js(`location.hash='alerts';await w(300);const t=h=>String((new Date().getHours()+h)%24).padStart(2,'0')+':00';for(const [k,h] of [['lunch',6],['dinner',7]]){const i=document.querySelector('[data-time='+k+']');i.value=t(h);i.dispatchEvent(new Event('change',{bubbles:true}));await w(200)}for(const k of ['breakfast','morning','afternoon','bedtime','water','workout','weigh'])$('on-'+k).click();await w(900)`);

let id = await remind('Vitamins');
await lock(); check('the phone is asleep', asleep());
check('the alarm rings on time while locked', await until(ringing, 110000));
await until(() => /AlarmActivity/.test(top()), 8000); await sleep(4000); shot('4-locked-alarm');
check('the screen wakes and shows the alarm', !asleep() && /AlarmActivity/.test(top()), top());
check('it plays sound as an alarm', await until(sounding, 5000), sh('dumpsys audio | grep -i "AudioPlaybackConfiguration" | tail -5'));
check('Done answers it', await until(() => tapText('Done'), 40000)); check('it stops ringing', await until(() => !ringing(), 10000));
await wake(); sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`); await sleep(2500);
check('HealthPlus records the answer', await until(async () => Object.values((await plan())?.days || {}).some(d => d.ack?.[id]), 8000));

id = await remind('Stretch');
sh('am kill ' + PKG); sh('input keyevent KEYCODE_HOME'); await sleep(800); sh(`am kill ${PKG}`); await lock();
check('an alarm rings after the app is closed', await until(ringing, 110000));
await until(() => /AlarmActivity/.test(top()), 8000); await sleep(4000); shot('5-closed-app-alarm');
check('the alarm fills the screen with the app closed', /AlarmActivity/.test(top()), top());
check('Snooze answers it', await until(() => tapText('Ring again in 10 minutes'), 40000)); check('snooze stops the sound', await until(() => !ringing(), 10000));
await sleep(800); check('it is set to ring again', alarms().includes(id), String(alarms()));
await wake();

sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`); await sleep(1500); await page();
check('the plan is still there after closing', (await plan())?.name === 'Ama');
check('the snooze reached HealthPlus', await until(async () => Object.values((await plan()).days).some(d => d.snooze?.[id]), 8000));
await js(`const p=JSON.parse(localStorage['chop-well']);location.hash='alerts';await w(300);$('on-dinner').click();await w(900)`);
check('turning a reminder off removes its alarm', await until(() => !alarms().includes('dinner'), 6000));
await js("location.hash='today';await w(200);$('eat-bedtime')?.click();await w(900)");
await js("location.hash='alerts';await w(300);$('testbtn').click()"); await lock();
check('the test alarm rings', await until(ringing, 25000)); await sleep(1500); shot('6-test-alarm'); await until(() => tapText('Got it'), 40000);
await wake();

// Someone who refuses notifications must still be able to stop an alarm
await until(() => !ringing(), 10000);
sh(`pm revoke ${PKG} android.permission.POST_NOTIFICATIONS`); await sleep(1500); start(); await page();
await js("location.hash='alerts';await w(300);HealthPlusPhone.postMessage(JSON.stringify({type:'test'}))"); sh('input keyevent KEYCODE_HOME');
check('without notifications it still sounds', await until(() => ringing() && sounding(), 30000));
start(); check('opening the app shows the alarm', await until(() => /AlarmActivity/.test(top()), 15000), top());
check('and it can be stopped', await until(() => tapText('Got it'), 40000) && await until(() => !ringing(), 10000));

adb('reboot'); await sleep(8000); adb('wait-for-device'); await until(() => sh('getprop sys.boot_completed').trim() === '1', 180000); await sleep(25000);
check('alarms return after the phone restarts', await until(() => alarms().includes('lunch'), 40000), String(alarms()));
const crash = adb('logcat', '-d', '-b', 'crash'); check('no crashes', !crash.includes(PKG), crash.slice(0, 1500));
writeFileSync(`${OUT}/log.txt`, adb('logcat', '-d').split('\n').filter(l => /healthplus/i.test(l)).slice(-400).join('\n'));
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
