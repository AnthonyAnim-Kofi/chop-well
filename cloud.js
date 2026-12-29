// Accounts and syncing. Loaded only when config.js is filled in; the app works fully without it.
import { CLOUD } from './config.js';
import { merge, same } from './merge.js';

const META = 'healthplus-sync';
const meta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch { return {}; } };
const setMeta = m => { try { m ? localStorage.setItem(META, JSON.stringify(m)) : localStorage.removeItem(META); } catch {} };
export const canEmail = !!CLOUD.email;
export const enabled = !!(CLOUD.url && CLOUD.key);

let db, user = null, hooks, channel, timer, running = null, again = false;
export const me = () => user;

// Fetches the account code once, and again on the next try if the connection failed.
let opening;
const client = () => opening ??= (async () => {
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/supabase.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  db = window.supabase.createClient(CLOUD.url, CLOUD.key, { auth: { flowType: 'pkce', storageKey: 'healthplus-auth' } });
  // Supabase asks that other calls are not made inside this callback, so hand over to the next tick.
  db.auth.onAuthStateChange((event, session) => setTimeout(() => signedIn(event, session?.user || null)));
  return db;
})().catch(e => { opening = null; throw e; });

// hooks: read() gives this device's plan, write(plan) replaces it, blank() is an empty plan, status(text), changed(event)
export async function start(h) {
  hooks = h;
  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  await client();
}

function signedIn(event, next) {
  const changed = next?.id !== user?.id;
  user = next;
  if (changed) {
    channel && db.removeChannel(channel);
    channel = user && db.channel('plan').on('postgres_changes', { event: '*', schema: 'public', table: 'plans', filter: `user_id=eq.${user.id}` }, () => sync()).subscribe();
    if (user) {
      if (meta().user && meta().user !== user.id) { hooks.write(hooks.blank()); setMeta(null); } // this device last held someone else's plan
      sync();
    }
  }
  if (changed || event === 'PASSWORD_RECOVERY') hooks.changed(event);
}

// Call after every local change
export function queue() { if (user) { clearTimeout(timer); timer = setTimeout(sync, 700); } }

// Returns true once this device and the account hold the same plan.
export function sync() {
  if (!user) return Promise.resolve(false);
  if (running) { again = true; return running; }
  hooks.status('Syncing…');
  running = (async () => {
    try {
      do { again = false; await once(); } while (again);
      hooks.status('Synced');
      return true;
    } catch (e) {
      console.warn('sync', e);
      hooks.status(navigator.onLine ? 'Could not sync. It will try again.' : 'Offline. Changes will sync when you reconnect.');
      return false;
    } finally { running = null; }
  })();
  return running;
}

async function once() {
  const id = user.id;
  for (let tries = 0; tries < 5; tries++) {
    const { data: row, error } = await db.from('plans').select('data,version').eq('user_id', id).maybeSingle();
    if (error) throw error;
    const m = meta(), linked = m.user === id, mine = hooks.read();
    const joined = row ? merge(linked ? m.base : hooks.blank(), mine, row.data, !linked) : mine;
    if (!row || !same(joined, row.data)) {
      const version = (row?.version || 0) + 1, values = { data: joined, version };
      const { data: saved, error: bad } = row
        ? await db.from('plans').update(values).eq('user_id', id).eq('version', row.version).select('version')
        : await db.from('plans').insert({ user_id: id, ...values }).select('version');
      if (bad && bad.code !== '23505') throw bad;
      if (!saved?.length) continue; // another device saved first: read again
    }
    if (user?.id !== id) return;
    // Something may have been ticked while waiting, so join that in too.
    const latest = hooks.read(), result = same(latest, mine) ? joined : merge(mine, latest, joined);
    setMeta({ user: id, base: joined });
    if (!same(result, latest)) hooks.write(result);
    if (!same(result, joined)) again = true;
    return;
  }
  throw new Error('kept changing on another device');
}

const back = () => location.origin + location.pathname;
const check = ({ data, error }) => { if (error) throw error; return data; };
export const signIn = async (email, password) => check(await (await client()).auth.signInWithPassword({ email, password }));
export const signUp = async (email, password) => check(await (await client()).auth.signUp({ email, password, options: { emailRedirectTo: back() } }));
export const forgot = async email => check(await (await client()).auth.resetPasswordForEmail(email, { redirectTo: back() }));
export const newPassword = async password => check(await (await client()).auth.updateUser({ password }));

export async function signOut() {
  clearTimeout(timer);
  if (!await sync()) throw new Error('unsynced');
  await stopPush();
  check(await db.auth.signOut({ scope: 'local' }));
  setMeta(null);
  hooks.write(hooks.blank());
}
export async function deleteAccount() {
  check(await db.rpc('delete_my_account'));
  await db.auth.signOut({ scope: 'local' }).catch(() => {});
  setMeta(null);
}

// ---------- alarms while the app is closed ----------
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const canPush = () => enabled && !!CLOUD.push && !!user && 'PushManager' in window;
export async function startPush() {
  if (!canPush() || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(CLOUD.push) });
  check(await db.from('devices').upsert({ endpoint: sub.endpoint, user_id: user.id, keys: sub.toJSON().keys, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }));
  return true;
}
export async function stopPush() {
  const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
  if (!sub) return;
  if (user) await db.from('devices').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}
