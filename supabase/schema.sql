-- HealthPlus accounts and syncing. Run once in the Supabase SQL editor.
-- Row level security is what keeps each person's plan private, so leave it on.

create table public.plans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 1000000),
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.plans enable row level security;
create policy "read own plan" on public.plans for select to authenticated using ((select auth.uid()) = user_id);
create policy "create own plan" on public.plans for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own plan" on public.plans for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Phones and computers that asked for alarms while the app is closed.
-- Only the browsers' own push services are allowed as addresses.
create table public.devices (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  user_id uuid not null references auth.users (id) on delete cascade,
  keys jsonb not null,
  zone text not null default 'Africa/Accra'
);
create index on public.devices (user_id);
alter table public.devices enable row level security;
create policy "own devices" on public.devices for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.plans, public.devices from anon, authenticated;
grant select, insert, update on public.plans to authenticated;
grant select, insert, update, delete on public.devices to authenticated;

grant select on public.plans to service_role;
grant select, delete on public.devices to service_role;

-- Lets a signed-in person erase their account and everything stored with it.
create function public.delete_my_account() returns void language sql security definer set search_path = '' as
$$ delete from auth.users where id = auth.uid() $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Server-only keys. No policies on purpose: only the reminder function and the schedule may read this.
create table public.server_settings (name text primary key, value jsonb not null);
alter table public.server_settings enable row level security;
revoke all on public.server_settings from anon, authenticated;
grant select, insert on public.server_settings to service_role;
insert into public.server_settings values ('cron', to_jsonb(encode(extensions.gen_random_bytes(32), 'hex')));

-- Tell a person's other devices when their plan changes
alter publication supabase_realtime add table public.plans;
