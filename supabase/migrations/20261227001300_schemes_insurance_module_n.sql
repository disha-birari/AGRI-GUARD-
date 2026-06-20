-- =====================================================================
-- AgriGuard Migration: 20261227001300_schemes_insurance_module_n.sql
-- Module N: Government Schemes & Insurance Information
-- Admin-approved publication with official source links & review dates
-- =====================================================================

create table if not exists public.gov_schemes (
  id uuid default gen_random_uuid() primary key,
  slug text not null unique,
  title text not null,
  state text not null default 'All India',
  category text not null check (category in (
    'income_support', 'crop_insurance', 'irrigation', 'credit', 'soil_health', 'market_access'
  )),
  farmer_categories text[] not null default '{All Farmers}',
  crops text[] not null default '{All Crops}',
  summary text not null,
  eligibility_checklist text[] not null default '{}',
  required_documents text[] not null default '{}',
  official_url text not null,
  deadline_note text,
  review_due_date date,
  approved boolean not null default false,
  approved_by uuid references public.profiles(id) on delete set null,
  last_verified_at date,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.gov_schemes enable row level security;
create policy "Approved schemes publicly readable; admins read all" on public.gov_schemes
  for select using (approved = true or public.is_admin());
create policy "Only admins publish or approve schemes" on public.gov_schemes
  for all using (public.is_admin()) with check (public.is_admin());

create table if not exists public.insurance_policies (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  scheme_name text not null default 'PMFBY',
  policy_number text,
  crop text not null,
  season text,
  sum_insured_inr numeric(14,2) check (sum_insured_inr is null or sum_insured_inr >= 0),
  valid_from date,
  valid_to date,
  official_portal_url text not null default 'https://pmfby.gov.in/',
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_insurance_policies_user on public.insurance_policies (user_id);
alter table public.insurance_policies enable row level security;
create policy "Users manage own insurance policies; admins read all" on public.insurance_policies
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());
