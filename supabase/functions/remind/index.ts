// Runs every minute and sends the reminders due right now to devices whose app may be closed.
// It does its own check: only the schedule in the database knows the secret. The push keys are made on the first run.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';
import { dueNow } from './due.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CONTACT = 'https://anthonyanim-kofi.github.io/chop-well/';

async function setting(name: string) {
  const { data, error } = await db.from('server_settings').select('value').eq('name', name).maybeSingle();
  if (error) throw error;
  return data?.value;
}
async function pushKeys() {
  let keys = await setting('push');
  if (!keys) {
    await db.from('server_settings').insert({ name: 'push', value: webpush.generateVAPIDKeys() }); // if two runs race, the first one stays
    keys = await setting('push');
  }
  return keys as { publicKey: string; privateKey: string };
}

Deno.serve(async req => {
  const secret = await setting('cron').catch(() => null);
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('no', { status: 401 });
  const { publicKey, privateKey } = await pushKeys();
  webpush.setVapidDetails(CONTACT, publicKey, privateKey);
  const now = new Date();
  let sent = 0, failed = 0;
  for (let from = 0; ; from += 500) {
    const { data: devices, error } = await db.from('devices').select('endpoint,keys,zone,user_id').order('endpoint').range(from, from + 499);
    if (error) return new Response('devices', { status: 500 });
    const users = [...new Set(devices.map(d => d.user_id))];
    const plans = [];
    for (let i = 0; i < users.length; i += 100) {
      const { data, error: bad } = await db.from('plans').select('user_id,data').in('user_id', users.slice(i, i + 100));
      if (bad) return new Response('plans', { status: 500 });
      plans.push(...data);
    }
    const byUser = new Map(plans.map(p => [p.user_id, p.data]));
    await Promise.all(devices.flatMap(d => dueNow(byUser.get(d.user_id), d.zone, now).map(async r => {
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: d.keys }, JSON.stringify(r), { TTL: 1800, urgency: 'high' });
        sent++;
      } catch (e) {
        failed++;
        const code = (e as { statusCode?: number }).statusCode || 0;
        // 404 and 410 mean the app was uninstalled or alarms were turned off
        if ([404, 410].includes(code)) await db.from('devices').delete().eq('endpoint', d.endpoint);
        else console.error('push failed', code);
      }
    })));
    if (devices.length < 500) break;
  }
  return Response.json({ sent, failed });
});
