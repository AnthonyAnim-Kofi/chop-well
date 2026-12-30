// Keeps a copy of the app on the device so it opens without internet.
// Change VERSION whenever any app file changes, or installed copies will keep the old one.
const VERSION = 'healthplus-13';
const FONTS = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap';
const FILES = ['./', 'styles.css', 'app.js', 'data.js', 'figures.js', 'photos.js', 'store.js', 'targets.js', 'reminders.js', 'merge.js', 'cloud.js', 'config.js', 'phone.js', 'vendor/supabase.js', 'manifest.webmanifest', 'img/athlete.webp', 'img/shake.jpg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const PHOTOS = 'avocado avocadoslices avocadotoast bananamilk bananas bananasmoothie banku beans beefstew bridge curl eggs eggsbread fufu fufumeat groundnuts jollof kenkey kontomire lunge meatfish milk nuts oats oatsegg okro omelette palava pancakes pbsandwich pbsmoothie peanutbutter plank press pushup redred rice ricestew row shake squat stepup sweetpotato waakye yam yamegg yoghurt'.split(' ').map(p => `photos/${p}.jpg`);

async function saveFonts(cache) {
  const css = await fetch(FONTS);
  if (!css.ok) return;
  await cache.put(FONTS, css.clone());
  await cache.addAll([...new Set((await css.text()).match(/https:[^)'"]+/g))]);
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  await cache.addAll([...FILES, ...PHOTOS].map(f => new Request(f, { cache: 'reload' })));
  await saveFonts(cache).catch(() => {}); // the app still works in a plain font
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^(chop-well|healthplus)-/.test(k) && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !(e.request.url.startsWith(self.registration.scope) || /^https:\/\/fonts\.g/.test(e.request.url))) return; // leave account traffic alone
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = e.request.mode === 'navigate' ? await cache.match('./') : await cache.match(e.request);
    return hit || fetch(e.request);
  })());
});

// ---------- reminders ----------
// A website cannot sound a phone's clock alarm, so the notification is shown again and again until it is answered.
const active = new Set(), wait = ms => new Promise(r => setTimeout(r, ms));
async function alarm({ id, label, body, tag }) {
  if (active.has(tag)) return;
  active.add(tag);
  const seen = (await self.clients.matchAll({ type: 'window' })).some(c => c.visibilityState === 'visible'); // the open app rings by itself
  const times = seen || id === 'test' || !('vibrate' in Notification.prototype) ? 1 : 8;
  for (let i = 0; i < times && active.has(tag); i++) {
    if (i) await wait(7000);
    if (!active.has(tag)) break;
    await self.registration.showNotification(label || 'HealthPlus', {
      body, tag, renotify: true, requireInteraction: true, vibrate: [700, 200, 700, 200, 700, 200, 1200], timestamp: Date.now(),
      icon: 'icons/icon-192.png', data: { id, tag }, actions: id === 'test' ? [] : [{ action: 'done', title: 'Done' }, { action: 'snooze', title: 'In 10 min' }],
    });
  }
  active.delete(tag);
}
async function stop(tag) {
  active.delete(tag);
  for (const n of await self.registration.getNotifications({ tag })) n.close();
}
self.addEventListener('push', e => {
  const r = e.data?.json() || {};
  e.waitUntil(alarm({ id: r.id, label: r.label, body: 'It is time. Tap to open the alarm.', tag: `${r.date}-${r.id}` }));
});
self.addEventListener('message', e => {
  if (e.data?.alarm) e.waitUntil(alarm(e.data.alarm));
  if (e.data?.stop) e.waitUntil(stop(e.data.stop));
});
self.addEventListener('notificationclose', e => active.delete(e.notification.data?.tag)); // swiped away
self.addEventListener('notificationclick', e => {
  const { id, tag } = e.notification.data || {}, how = e.action || 'ring';
  active.delete(tag);
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window' });
    if (open) { if (id && id !== 'test') open.postMessage({ id, how }); return open.focus(); }
    return self.clients.openWindow(id && id !== 'test' ? `./?reminder=${encodeURIComponent(id)}&how=${how}` : './');
  })());
});
