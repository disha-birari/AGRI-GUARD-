-- =====================================================================
-- AgriGuard Migration: 20261227001000_fpo_group_selling_module_k.sql
-- Module K: FPO & Group Selling (Aggregation & Pro-Rata Settlements)
-- =====================================================================

create table if not exists public.organizations (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  org_type text not null check (org_type in ('fpo', 'cooperative', 'shg', 'farmer_group')) default 'fpo',
  registration_no text,
  manager_id uuid not null references public.profiles(id) on delete restrict,
  state text,
  district text,
  verified boolean not null default false,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_organizations_manager on public.organizations (manager_id);
alter table public.organizations enable row level security;
create policy "Organizations readable by authenticated users" on public.organizations for select using (auth.role() = 'authenticated' or public.is_admin());
create policy "Managers create own organizations" on public.organizations for insert with check (manager_id = (select auth.uid()) or public.is_admin());

create table if not exists public.organization_members (
  id uuid default gen_random_uuid() primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('manager', 'member')) default 'member',
  status text not null check (status in ('invited', 'pending', 'approved', 'rejected')) default 'invited',
  joined_at timestamptz not null default timezone('utc'::text, now()),
  unique (organization_id, user_id)
);

create index if not exists idx_org_members_org on public.organization_members (organization_id);
create index if not exists idx_org_members_user on public.organization_members (user_id);
alter table public.organization_members enable row level security;
create policy "Members and managers view org roster" on public.organization_members
  for select using (
    user_id = (select auth.uid())
    or exists (select 1 from public.organizations o where o.id = organization_id and o.manager_id = (select auth.uid()))
    or public.is_admin()
  );

create table if not exists public.aggregation_batches (
  id uuid default gen_random_uuid() primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  crop text not null,
  quality_grade text not null default 'Grade A',
  total_approved_kg numeric(14,2) not null default 0 check (total_approved_kg >= 0),
  asking_price_per_kg numeric(12,2) not null check (asking_price_per_kg > 0),
  status text not null check (status in ('collecting', 'listed', 'ordered', 'settled')) default 'collecting',
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_agg_batches_org on public.aggregation_batches (organization_id);
alter table public.aggregation_batches enable row level security;
create policy "Listed aggregation batches publicly readable" on public.aggregation_batches
  for select using (status in ('listed', 'ordered', 'settled') or public.is_admin());

create table if not exists public.batch_contributions (
  id uuid default gen_random_uuid() primary key,
  batch_id uuid not null references public.aggregation_batches(id) on delete cascade,
  member_user_id uuid not null references public.profiles(id) on delete restrict,
  quantity_kg numeric(14,2) not null check (quantity_kg > 0),
  quality_grade text not null default 'Grade A',
  status text not null check (status in ('pending', 'approved', 'rejected')) default 'pending',
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_batch_contrib_batch on public.batch_contributions (batch_id);
alter table public.batch_contributions enable row level security;
create policy "Contributors and managers view contributions" on public.batch_contributions
  for select using (
    member_user_id = (select auth.uid())
    or exists (
      select 1 from public.aggregation_batches b
      join public.organizations o on o.id = b.organization_id
      where b.id = batch_id and o.manager_id = (select auth.uid())
    )
    or public.is_admin()
  );

create table if not exists public.fpo_settlements (
  id uuid default gen_random_uuid() primary key,
  batch_id uuid not null unique references public.aggregation_batches(id) on delete restrict,
  gross_amount_inr numeric(14,2) not null check (gross_amount_inr > 0),
  platform_fee_inr numeric(14,2) not null check (platform_fee_inr >= 0),
  net_distributable_inr numeric(14,2) not null check (net_distributable_inr >= 0),
  payout_splits jsonb not null default '[]'::jsonb,
  settled_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.fpo_settlements enable row level security;
create policy "Managers and admins view FPO settlements" on public.fpo_settlements
  for select using (
    exists (
      select 1 from public.aggregation_batches b
      join public.organizations o on o.id = b.organization_id
      where b.id = batch_id and o.manager_id = (select auth.uid())
    )
    or public.is_admin()
  );
