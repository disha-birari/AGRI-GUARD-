-- Supabase SQL Database Schema (Strict Per-User RLS, Zero Hardcoded Seed Data)
-- -------------------------------------------------------------
-- Instructions:
-- 1. Open your Supabase Project Dashboard -> SQL Editor -> New query.
-- 2. Paste this entire file and click "Run".
-- -------------------------------------------------------------

-- 1. Profiles Table
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  name text,
  email text,
  role text check (role in ('farmer', 'expert', 'admin')) default 'farmer',
  avatar text,
  language text default 'en',
  phone text,
  state text,
  district text,
  village text,
  farm_size text,
  crops text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile." on public.profiles
  for select using (auth.uid() = id);

create policy "Users can insert their own profile." on public.profiles
  for insert with check (auth.uid() = id);

create policy "Users can update their own profile." on public.profiles
  for update using (auth.uid() = id);

-- 2. Crop Diagnosis Scans Table
create table if not exists public.scans (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  crop text not null,
  disease text not null,
  confidence numeric not null,
  severity text not null,
  status text not null,
  img text,
  treatment_summary text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.scans enable row level security;

create policy "Users can view their own scans." on public.scans
  for select using (auth.uid() = user_id);

create policy "Users can insert their own scans." on public.scans
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own scans." on public.scans
  for update using (auth.uid() = user_id);

-- 3. Voice Consultation Logs Table
create table if not exists public.voice_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  query text not null,
  response text not null,
  lang text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.voice_logs enable row level security;

create policy "Users can view their own voice logs." on public.voice_logs
  for select using (auth.uid() = user_id);

create policy "Users can insert their own voice logs." on public.voice_logs
  for insert with check (auth.uid() = user_id);

-- 4. Alerts & Notifications Table
create table if not exists public.notifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null,
  sev text not null,
  title text not null,
  msg text not null,
  read boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.notifications enable row level security;

create policy "Users can view their own notifications." on public.notifications
  for select using (auth.uid() = user_id);

create policy "Users can insert their own notifications." on public.notifications
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own notifications." on public.notifications
  for update using (auth.uid() = user_id);

-- 5. Farm Records Table (Fertilizer, Irrigation, Treatment, Harvest, Planting)
create table if not exists public.farm_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null,
  note text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.farm_records enable row level security;

create policy "Users can manage their own farm records." on public.farm_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 6. Price Alerts Table
create table if not exists public.price_alerts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  crop text not null,
  target_price numeric not null,
  fired boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.price_alerts enable row level security;

create policy "Users can manage their own price alerts." on public.price_alerts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 7. PMFBY Insurance Claims Table
create table if not exists public.insurance_claims (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  peril_type text not null,
  crop text not null,
  affected_acres numeric not null,
  sum_insured_per_acre numeric not null,
  damage_percent numeric not null,
  estimated_compensation numeric not null,
  lat numeric,
  lon numeric,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.insurance_claims enable row level security;

create policy "Users can manage their own insurance claims." on public.insurance_claims
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 8. Expert Review Queue Table
create table if not exists public.expert_queries (
  id uuid default gen_random_uuid() primary key,
  farmer_id uuid references public.profiles(id) on delete cascade,
  farmer_name text not null,
  crop text not null,
  disease text not null,
  conf numeric not null,
  query text not null,
  response text,
  status text not null check (status in ('pending', 'answered')) default 'pending',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.expert_queries enable row level security;

create policy "Expert queries viewable by authenticated users." on public.expert_queries
  for select using (auth.role() = 'authenticated');

create policy "Farmers can insert queries." on public.expert_queries
  for insert with check (auth.uid() = farmer_id);

create policy "Experts can update queries." on public.expert_queries
  for update using (auth.role() = 'authenticated');

-- 9. Trigger for Automatic Profile Creation on auth.users Signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, email, role, avatar, language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', 'New Farmer'),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'farmer'),
    coalesce(new.raw_user_meta_data->>'avatar', 'NF'),
    coalesce(new.raw_user_meta_data->>'language', 'en')
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
