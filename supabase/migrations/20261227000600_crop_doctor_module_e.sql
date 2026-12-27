-- =====================================================================
-- AgriGuard Migration: 20261227000600_crop_doctor_module_e.sql
-- Module E: Crop Doctor & AI Diagnosis Decision-Support System
-- =====================================================================

create table if not exists public.diagnosis_cases (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  crop text not null,
  variety text,
  plant_part text not null check (plant_part in ('leaf', 'stem', 'root', 'fruit', 'whole_plant')) default 'leaf',
  symptoms text not null,
  symptom_onset_date date,
  location_label text,
  growth_stage text,
  status text not null check (status in ('open', 'needs_more_photos', 'expert_review', 'resolved')) default 'open',
  follow_up_notes text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_diagnosis_cases_user on public.diagnosis_cases (user_id, created_at desc);
create index if not exists idx_diagnosis_cases_status on public.diagnosis_cases (status);
alter table public.diagnosis_cases enable row level security;
create policy "Farmers manage own diagnosis cases; experts/admins view escalated" on public.diagnosis_cases
  for select using (user_id = (select auth.uid()) or status = 'expert_review' or public.is_admin());
create policy "Farmers create own diagnosis cases" on public.diagnosis_cases
  for insert with check (user_id = (select auth.uid()) or public.is_admin());
create policy "Farmers update own diagnosis cases" on public.diagnosis_cases
  for update using (user_id = (select auth.uid()) or public.is_admin());

create table if not exists public.diagnosis_images (
  id uuid default gen_random_uuid() primary key,
  case_id uuid not null references public.diagnosis_cases(id) on delete cascade,
  storage_path text not null,
  quality_score numeric(4,2),
  blur_warning boolean not null default false,
  uploaded_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_diagnosis_images_case on public.diagnosis_images (case_id);
alter table public.diagnosis_images enable row level security;
create policy "Read images with case" on public.diagnosis_images
  for select using (
    exists (
      select 1 from public.diagnosis_cases c
      where c.id = case_id and (c.user_id = (select auth.uid()) or c.status = 'expert_review' or public.is_admin())
    )
  );

create table if not exists public.diagnosis_results (
  id uuid default gen_random_uuid() primary key,
  case_id uuid not null references public.diagnosis_cases(id) on delete cascade,
  model_name text not null,
  model_version text not null,
  possible_issue text not null,
  confidence numeric(4,3) not null check (confidence >= 0 and confidence <= 1),
  uncertainty_note text not null,
  supporting_evidence text[] not null default '{}',
  differential_causes text[] not null default '{}',
  non_chemical_steps text[] not null default '{}',
  chemical_options_allowed boolean not null default false,
  ppe_warnings text[] not null default '{}',
  phi_warning text,
  escalate_to_expert boolean not null default true,
  advisory_sources text[] not null default '{}',
  advisory_date date not null default current_date,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_diagnosis_results_case on public.diagnosis_results (case_id);
alter table public.diagnosis_results enable row level security;
create policy "Read results with case" on public.diagnosis_results
  for select using (
    exists (
      select 1 from public.diagnosis_cases c
      where c.id = case_id and (c.user_id = (select auth.uid()) or c.status = 'expert_review' or public.is_admin())
    )
  );

create table if not exists public.expert_reviews (
  id uuid default gen_random_uuid() primary key,
  case_id uuid not null references public.diagnosis_cases(id) on delete cascade,
  expert_id uuid references public.profiles(id) on delete set null,
  confirmed_issue text,
  verified_treatment text,
  review_notes text,
  status text not null check (status in ('pending', 'completed')) default 'pending',
  created_at timestamptz not null default timezone('utc'::text, now()),
  completed_at timestamptz
);

create index if not exists idx_expert_reviews_case on public.expert_reviews (case_id);
alter table public.expert_reviews enable row level security;
create policy "Case owners, assigned experts, and admins read expert reviews" on public.expert_reviews
  for select using (
    expert_id = (select auth.uid())
    or exists (select 1 from public.diagnosis_cases c where c.id = case_id and c.user_id = (select auth.uid()))
    or public.is_admin()
  );
