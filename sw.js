// Keeps a copy of the app on the device so it opens without internet.
// Change VERSION whenever any app file changes, or installed copies will keep the old one.
const VERSION = 'healthplus-7';
const FONTS = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap';
const FILES = ['./', 'styles.css', 'app.js', 'data.js', 'figures.js', 'photos.js', 'store.js', 'targets.js', 'reminders.js', 'merge.js', 'cloud.js', 'config.js', 'vendor/supabase.js', 'manifest.webmanifest', 'img/athlete.webp', 'img/shake.jpg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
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
self.addEventListener('push', e => {
  const r = e.data?.json() || {};
  e.waitUntil(self.registration.showNotification(r.label || 'HealthPlus', { body: 'Time for this one. Tap to open HealthPlus.', tag: `${r.date}-${r.id}`, icon: 'icons/icon-192.png', data: { id: r.id }, actions: [{ action: 'done', title: 'Done' }, { action: 'snooze', title: 'In 10 min' }] }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { id } = e.notification.data || {}, how = e.action, act = how && id && id !== 'test';
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window' });
    if (open) { if (act) open.postMessage({ id, how }); return open.focus(); }
    return self.clients.openWindow(act ? `./?reminder=${encodeURIComponent(id)}&how=${how}` : './');
  })());
});
