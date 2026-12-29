-- Rings the reminder function every minute. Replace PROJECT and SECRET, then run in the SQL editor.
-- Do not save the real secret in this file.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('healthplus-reminders', '* * * * *', $$
  select net.http_post(url := 'https://PROJECT.supabase.co/functions/v1/remind', headers := '{"x-cron-secret":"SECRET"}'::jsonb)
$$);
