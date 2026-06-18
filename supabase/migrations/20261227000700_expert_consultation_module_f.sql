-- =====================================================================
-- AgriGuard Migration: 20261227000700_expert_consultation_module_f.sql
-- Module F: Agronomist / Expert Consultation (Case-level RLS & Realtime)
-- =====================================================================

create table if not exists public.expert_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  display_name text not null,
  qualification text not null,
  specialization text not null,
  languages text[] not null default '{English}',
  consultation_mode text not null check (consultation_mode in ('free', 'paid')) default 'free',
  fee_inr numeric(10,2) not null default 0 check (fee_inr >= 0),
  verified boolean not null default false,
  suspended boolean not null default false,
  rating_avg numeric(3,2) not null default 0,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.expert_profiles enable row level security;
create policy "Active verified experts publicly readable; owners and admins view all" on public.expert_profiles
  for select using ((verified and not suspended) or user_id = (select auth.uid()) or public.is_admin());
create policy "Only admins suspend or verify experts" on public.expert_profiles
  for update using (public.is_admin()) with check (public.is_admin());

create table if not exists public.consultation_cases (
  id uuid default gen_random_uuid() primary key,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  expert_id uuid references public.profiles(id) on delete set null,
  crop text not null,
  issue_summary text not null,
  question text not null,
  mode text not null check (mode in ('free', 'paid')) default 'free',
  share_farm_records boolean not null default false,
  status text not null check (status in (
    'open', 'accepted', 'declined', 'info_requested', 'follow_up', 'resolved'
  )) default 'open',
  recommendation_text text,
  rating integer check (rating is null or (rating >= 1 and rating <= 5)),
  farmer_feedback text,
  first_response_at timestamptz,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_consultation_cases_farmer on public.consultation_cases (farmer_id, created_at desc);
create index if not exists idx_consultation_cases_expert on public.consultation_cases (expert_id, status);
alter table public.consultation_cases enable row level security;
create policy "Case participants and admins read cases" on public.consultation_cases
  for select using (
    farmer_id = (select auth.uid())
    or expert_id = (select auth.uid())
    or (status = 'open' and exists (select 1 from public.expert_profiles e where e.user_id = (select auth.uid()) and e.verified and not e.suspended))
    or public.is_admin()
  );
create policy "Farmers create own cases" on public.consultation_cases
  for insert with check (farmer_id = (select auth.uid()) or public.is_admin());
create policy "Case participants and admins update cases" on public.consultation_cases
  for update using (farmer_id = (select auth.uid()) or expert_id = (select auth.uid()) or public.is_admin());

create table if not exists public.case_messages (
  id uuid default gen_random_uuid() primary key,
  case_id uuid not null references public.consultation_cases(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('farmer', 'expert', 'admin')),
  body text not null,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_case_messages_case on public.case_messages (case_id, created_at asc);
alter table public.case_messages enable row level security;
create policy "Case participants read messages" on public.case_messages
  for select using (
    exists (
      select 1 from public.consultation_cases c
      where c.id = case_id and (c.farmer_id = (select auth.uid()) or c.expert_id = (select auth.uid()) or public.is_admin())
    )
  );
create policy "Case participants post messages" on public.case_messages
  for insert with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.consultation_cases c
      where c.id = case_id and (c.farmer_id = (select auth.uid()) or c.expert_id = (select auth.uid()) or public.is_admin())
    )
  );

create table if not exists public.case_attachments (
  id uuid default gen_random_uuid() primary key,
  case_id uuid not null references public.consultation_cases(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.case_attachments enable row level security;
create policy "Case participants read attachments" on public.case_attachments
  for select using (
    exists (
      select 1 from public.consultation_cases c
      where c.id = case_id and (c.farmer_id = (select auth.uid()) or c.expert_id = (select auth.uid()) or public.is_admin())
    )
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.case_messages;
  end if;
exception when others then
  null;
end $$;
