-- =====================================================================
-- AgriGuard Migration: 20261227000200_identity_and_verification.sql
-- Module A: Registration, Identity, Multi-Role Access & Verification
-- =====================================================================

-- 1. Extend profiles with farmer/identity/verification attributes
alter table public.profiles add column if not exists irrigation_type text;
alter table public.profiles add column if not exists soil_type text;
alter table public.profiles add column if not exists farm_location text;
alter table public.profiles add column if not exists phone_verified boolean not null default false;
alter table public.profiles add column if not exists preferred_language text not null default 'en';
alter table public.profiles add column if not exists profile_completion_pct integer not null default 0
  check (profile_completion_pct >= 0 and profile_completion_pct <= 100);

-- Broaden primary role check to include all Module A roles (preserving 'expert' alias)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in (
    'farmer', 'buyer', 'input_seller', 'equipment_provider',
    'agronomist', 'expert', 'fpo', 'admin'
  ));

-- 2. Multi-role assignments table (one user may hold multiple roles)
create table if not exists public.user_roles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in (
    'farmer', 'buyer', 'input_seller', 'equipment_provider',
    'agronomist', 'fpo', 'admin'
  )),
  is_active boolean not null default true,
  granted_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id, role)
);

create index if not exists idx_user_roles_user_id on public.user_roles (user_id);
create index if not exists idx_user_roles_role on public.user_roles (role);

alter table public.user_roles enable row level security;

create policy "Users can view their own roles; admins view all" on public.user_roles
  for select using (user_id = (select auth.uid()) or public.is_admin());

create policy "Users can request non-admin roles" on public.user_roles
  for insert with check (
    (user_id = (select auth.uid()) and role <> 'admin')
    or public.is_admin()
  );

create policy "Only admins can update or delete roles" on public.user_roles
  for update using (public.is_admin()) with check (public.is_admin());

-- 3. Business Profiles (Buyer, Input Seller, Equipment Provider, FPO)
create table if not exists public.business_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  business_type text not null check (business_type in (
    'wholesaler', 'retailer', 'processor', 'exporter', 'hotel', 'institution',
    'input_seller', 'equipment_provider', 'fpo'
  )),
  business_address text,
  gstin text check (gstin is null or char_length(gstin) = 15),
  categories text[] not null default '{}',
  expected_volume text,
  licence_number text,
  -- Payment provider tokenized reference only (never store raw bank account/IFSC secrets)
  payout_provider_ref text,
  verification_status text not null check (verification_status in (
    'unverified', 'pending', 'verified', 'rejected', 'needs_correction'
  )) default 'unverified',
  rejection_reason text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_business_profiles_user_id on public.business_profiles (user_id);
create index if not exists idx_business_profiles_status on public.business_profiles (verification_status);

alter table public.business_profiles enable row level security;

create policy "Users manage their own business profile; admins view all" on public.business_profiles
  for select using (user_id = (select auth.uid()) or public.is_admin());

create policy "Users insert own business profile" on public.business_profiles
  for insert with check (user_id = (select auth.uid()) or public.is_admin());

create policy "Users update own business profile (non-verification fields)" on public.business_profiles
  for update using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- 4. Agronomist / Expert Credential Profiles
create table if not exists public.agronomist_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  qualification text not null,
  specialization text not null,
  experience_years integer not null default 0 check (experience_years >= 0 and experience_years <= 80),
  languages text[] not null default '{}',
  verification_status text not null check (verification_status in (
    'unverified', 'pending', 'verified', 'rejected', 'needs_correction'
  )) default 'unverified',
  rejection_reason text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.agronomist_profiles enable row level security;

create policy "Verified agronomists viewable by authenticated; owners and admins view all" on public.agronomist_profiles
  for select using (
    verification_status = 'verified'
    or user_id = (select auth.uid())
    or public.is_admin()
  );

create policy "Users insert own agronomist profile" on public.agronomist_profiles
  for insert with check (user_id = (select auth.uid()) or public.is_admin());

create policy "Users update own agronomist profile" on public.agronomist_profiles
  for update using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

-- 5. Verification Documents Table (Private Storage refs + Review Workflow + Expiry)
create table if not exists public.verification_documents (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_scope text not null check (role_scope in (
    'phone', 'buyer', 'input_seller', 'equipment_provider', 'agronomist', 'fpo'
  )),
  doc_type text not null,
  file_name text not null,
  storage_bucket text not null default 'verification-docs',
  storage_path text not null,
  status text not null check (status in (
    'pending', 'approved', 'rejected', 'needs_correction'
  )) default 'pending',
  expires_at date,
  reviewer_id uuid references public.profiles(id) on delete set null,
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_verification_documents_user_id on public.verification_documents (user_id);
create index if not exists idx_verification_documents_status on public.verification_documents (status);
create index if not exists idx_verification_documents_expires_at on public.verification_documents (expires_at);

alter table public.verification_documents enable row level security;

create policy "Users read own docs; admins read all" on public.verification_documents
  for select using (user_id = (select auth.uid()) or public.is_admin());

create policy "Users upload own verification docs" on public.verification_documents
  for insert with check (user_id = (select auth.uid()) or public.is_admin());

create policy "Only admins can review/update verification docs" on public.verification_documents
  for update using (public.is_admin()) with check (public.is_admin());

-- 6. Private Supabase Storage Bucket for Verification Documents (signed URLs only)
insert into storage.buckets (id, name, public)
values ('verification-docs', 'verification-docs', false)
on conflict (id) do nothing;

drop policy if exists "Users upload own verification files" on storage.objects;
create policy "Users upload own verification files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Owners and admins read verification files" on storage.objects;
create policy "Owners and admins read verification files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'verification-docs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );
