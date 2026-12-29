// Keeps a copy of the app on the device so it opens without internet.
// Change VERSION whenever any app file changes, or installed copies will keep the old one.
const VERSION = 'healthplus-2';
const FONTS = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap';
const FILES = ['./', 'styles.css', 'app.js', 'data.js', 'figures.js', 'photos.js', 'store.js', 'targets.js', 'manifest.webmanifest', 'img/athlete.webp', 'img/shake.jpg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const PHOTOS = 'avocado avocadotoast bananas banku beans beefstew eggs eggsbread fufu groundnuts jollof kenkey kontomire meatfish milk nuts oats okro omelette palava pancakes pbsandwich peanutbutter redred rice ricestew smoothie sweetpotato waakye yam yamegg yoghurt'.split(' ').map(p => `photos/${p}.jpg`);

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
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = e.request.mode === 'navigate' ? await cache.match('./') : await cache.match(e.request);
    return hit || fetch(e.request);
  })());
});
