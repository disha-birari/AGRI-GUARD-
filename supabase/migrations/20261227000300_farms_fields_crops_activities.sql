-- =====================================================================
-- AgriGuard Migration: 20261227000300_farms_fields_crops_activities.sql
-- Farmer Dashboard Relational Tables + Realtime Publication + RLS
-- =====================================================================

-- 1. Farms
create table if not exists public.farms (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  state text,
  district text,
  village text,
  total_acres numeric(10,2) not null default 0 check (total_acres >= 0),
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_farms_user_id on public.farms (user_id);
alter table public.farms enable row level security;

create policy "Farmers manage own farms; admins view all" on public.farms
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- 2. Fields (with GPS / manual GeoJSON boundary support)
create table if not exists public.fields (
  id uuid default gen_random_uuid() primary key,
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  area_acres numeric(10,2) not null check (area_acres > 0),
  soil_type text,
  irrigation_type text,
  center_lat numeric(9,6),
  center_lon numeric(9,6),
  boundary_geojson jsonb,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_fields_farm_id on public.fields (farm_id);
create index if not exists idx_fields_user_id on public.fields (user_id);
alter table public.fields enable row level security;

create policy "Farmers manage own fields; admins view all" on public.fields
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- 3. Crop Cycles
create table if not exists public.crop_cycles (
  id uuid default gen_random_uuid() primary key,
  field_id uuid references public.fields(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  crop text not null,
  variety text,
  sowing_date date not null,
  expected_harvest_date date,
  area_acres numeric(10,2) not null default 1 check (area_acres > 0),
  status text not null check (status in ('active', 'harvested', 'failed')) default 'active',
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_crop_cycles_user_id on public.crop_cycles (user_id);
create index if not exists idx_crop_cycles_field_id on public.crop_cycles (field_id);
create index if not exists idx_crop_cycles_status on public.crop_cycles (status);
alter table public.crop_cycles enable row level security;

create policy "Farmers manage own crop cycles; admins view all" on public.crop_cycles
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- 4. Farm Activities (with optional photo, reminder schedule, and sharing)
create table if not exists public.farm_activities (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  field_id uuid references public.fields(id) on delete set null,
  crop_cycle_id uuid references public.crop_cycles(id) on delete set null,
  activity_type text not null check (activity_type in (
    'sowing', 'irrigation', 'fertiliser', 'spraying', 'pruning', 'harvesting'
  )),
  title text not null,
  notes text,
  photo_url text,
  scheduled_for date,
  completed_at timestamptz,
  shared_with text not null check (shared_with in ('none', 'agronomist', 'buyer', 'both')) default 'none',
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_farm_activities_user_id on public.farm_activities (user_id, created_at desc);
create index if not exists idx_farm_activities_scheduled on public.farm_activities (user_id, scheduled_for);
create index if not exists idx_farm_activities_type on public.farm_activities (activity_type);
alter table public.farm_activities enable row level security;

create policy "Farmers manage own activities; shared visible to authenticated" on public.farm_activities
  for select using (
    user_id = (select auth.uid())
    or shared_with in ('agronomist', 'buyer', 'both')
    or public.is_admin()
  );

create policy "Farmers insert own activities" on public.farm_activities
  for insert with check (user_id = (select auth.uid()) or public.is_admin());

create policy "Farmers update own activities" on public.farm_activities
  for update using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- 5. Alerts (weather, crop health, irrigation, orders, schemes)
create table if not exists public.alerts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  alert_type text not null check (alert_type in ('weather', 'crop_health', 'irrigation', 'order', 'scheme', 'insurance')),
  severity text not null check (severity in ('low', 'medium', 'high')) default 'medium',
  title text not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_alerts_user_id on public.alerts (user_id, created_at desc);
alter table public.alerts enable row level security;

create policy "Users manage own alerts" on public.alerts
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- Enable Supabase Realtime for live alerts and order updates where publication exists
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.alerts;
    alter publication supabase_realtime add table public.trade_contracts;
  end if;
exception when others then
  -- Ignore if already added to publication
  null;
end $$;
