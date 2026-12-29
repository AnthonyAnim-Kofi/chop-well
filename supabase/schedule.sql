-- Rings the reminder function every minute. For another project, change the address.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('healthplus-reminders', '* * * * *', $$
  select net.http_post(
    url := 'https://uvizffrrjrxiogrypacb.supabase.co/functions/v1/remind',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select value #>> '{}' from public.server_settings where name = 'cron')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000)
$$);
select cron.schedule('healthplus-tidy', '17 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '2 days' $$);
