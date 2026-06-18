-- =====================================================================
-- AgriGuard Migration: 20261227000800_irrigation_soil_fertilizer_module_i.sql
-- Module I: Irrigation, Soil & Fertiliser Planner
-- =====================================================================

create table if not exists public.soil_tests (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  field_id uuid references public.fields(id) on delete set null,
  soil_type text not null,
  water_source text not null default 'Borewell / Tubewell',
  ph numeric(4,2) check (ph is null or (ph >= 0 and ph <= 14)),
  organic_carbon_pct numeric(5,2) check (organic_carbon_pct is null or (organic_carbon_pct >= 0 and organic_carbon_pct <= 15)),
  nitrogen_kg_acre numeric(10,2) check (nitrogen_kg_acre is null or nitrogen_kg_acre >= 0),
  phosphorus_kg_acre numeric(10,2) check (phosphorus_kg_acre is null or phosphorus_kg_acre >= 0),
  potassium_kg_acre numeric(10,2) check (potassium_kg_acre is null or potassium_kg_acre >= 0),
  card_file_url text,
  tested_at date not null default current_date,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_soil_tests_user on public.soil_tests (user_id, tested_at desc);
alter table public.soil_tests enable row level security;
create policy "Farmers manage own soil tests; admins view all" on public.soil_tests
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

create table if not exists public.crop_stages (
  id uuid default gen_random_uuid() primary key,
  crop text not null,
  variety text not null default 'Standard',
  init_days integer not null check (init_days > 0),
  mid_days integer not null check (mid_days > 0),
  late_days integer not null check (late_days > 0),
  kc_init numeric(4,2) not null,
  kc_mid numeric(4,2) not null,
  kc_end numeric(4,2) not null,
  n_target_kg_acre numeric(8,2) not null default 60,
  p_target_kg_acre numeric(8,2) not null default 30,
  k_target_kg_acre numeric(8,2) not null default 30,
  unique (crop, variety)
);

alter table public.crop_stages enable row level security;
create policy "Crop stages publicly readable" on public.crop_stages for select using (true);

create table if not exists public.fertilizer_plans (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  soil_test_id uuid references public.soil_tests(id) on delete set null,
  crop text not null,
  variety text,
  area_acres numeric(10,2) not null check (area_acres > 0),
  recommended_n_kg numeric(10,2) not null default 0,
  recommended_p_kg numeric(10,2) not null default 0,
  recommended_k_kg numeric(10,2) not null default 0,
  urea_kg numeric(10,2) not null default 0,
  ssp_kg numeric(10,2) not null default 0,
  mop_kg numeric(10,2) not null default 0,
  actual_n_kg numeric(10,2),
  actual_p_kg numeric(10,2),
  actual_k_kg numeric(10,2),
  assumptions text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_fertilizer_plans_user on public.fertilizer_plans (user_id, created_at desc);
alter table public.fertilizer_plans enable row level security;
create policy "Farmers manage own fertilizer plans; admins view all" on public.fertilizer_plans
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- Extend existing irrigation_logs with estimated vs actual tracking & equipment params
alter table public.irrigation_logs add column if not exists estimated_liters numeric(14,2);
alter table public.irrigation_logs add column if not exists actual_liters numeric(14,2);
alter table public.irrigation_logs add column if not exists water_source text;
alter table public.irrigation_logs add column if not exists system_type text;
alter table public.irrigation_logs add column if not exists emitter_count_per_acre integer;
alter table public.irrigation_logs add column if not exists emitter_flow_lph numeric(6,2);
