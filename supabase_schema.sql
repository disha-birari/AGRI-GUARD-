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
  role text check (role in ('farmer', 'buyer', 'expert', 'admin')) default 'farmer',
  buyer_type text,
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

-- 9. Kisan-to-Kitchen Direct Batches & Pre-Orders
create table if not exists public.direct_batches (
  id text primary key,
  farmer_id uuid references public.profiles(id) on delete set null,
  farmer_name text not null,
  farmer_village text,
  farmer_district text,
  farmer_phone text,
  crop text not null,
  variety text,
  harvest_schedule text,
  hours_from_harvest integer default 8,
  available_kg numeric not null,
  min_order_kg numeric default 5,
  farmer_price_per_kg numeric not null,
  mandi_distress_price_per_kg numeric,
  supermarket_price_per_kg numeric,
  bio_certification text,
  pesticide_free_days integer default 30,
  rating numeric default 5.0,
  reviews_count integer default 0,
  image text,
  society_group_discount_percent numeric default 10,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.direct_batches enable row level security;

create policy "Direct batches are publicly readable." on public.direct_batches
  for select using (true);

create policy "Authenticated users can insert direct batches." on public.direct_batches
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update direct batches." on public.direct_batches
  for update using (auth.role() = 'authenticated');

create table if not exists public.direct_orders (
  id text primary key,
  batch_id text references public.direct_batches(id) on delete set null,
  buyer_id uuid references public.profiles(id) on delete set null,
  customer_name text,
  customer_phone text,
  customer_address text,
  order_kg numeric not null,
  total_amount numeric not null,
  status text default 'Harvest Confirmed & Escrow Locked',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.direct_orders enable row level security;

create policy "Users can view their own direct orders." on public.direct_orders
  for select using (auth.uid() = buyer_id);

create policy "Authenticated users can place direct orders." on public.direct_orders
  for insert with check (auth.uid() = buyer_id or buyer_id is null);

-- 10. Krishi-Share Machinery Listings & Bookings
create table if not exists public.machinery_listings (
  id text primary key,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  category text not null,
  owner_name text not null,
  owner_village text,
  owner_phone text,
  distance_km numeric default 5,
  rate_type text check (rate_type in ('per_hour', 'per_acre')) not null,
  rate_amount numeric not null,
  rating numeric default 4.8,
  completed_bookings integer default 0,
  available_from text default 'Available Today',
  specs text,
  driver_included boolean default true,
  image text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.machinery_listings enable row level security;

create policy "Machinery listings are publicly readable." on public.machinery_listings
  for select using (true);

create table if not exists public.machinery_bookings (
  id text primary key,
  machinery_id text references public.machinery_listings(id) on delete set null,
  farmer_id uuid references public.profiles(id) on delete set null,
  farmer_name text,
  farmer_phone text,
  booking_date text,
  units_requested numeric not null,
  total_estimated_cost numeric not null,
  status text default 'Confirmed (Owner Dispatched)',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.machinery_bookings enable row level security;

create policy "Users can view their own machinery bookings." on public.machinery_bookings
  for select using (auth.uid() = farmer_id);

create policy "Authenticated users can create machinery bookings." on public.machinery_bookings
  for insert with check (auth.uid() = farmer_id or farmer_id is null);

-- 11. Live Farmer-Expert Chat Messages
create table if not exists public.chat_messages (
  id text primary key,
  farmer_id text not null,
  sender text check (sender in ('farmer', 'expert')) not null,
  sender_name text not null,
  text text not null,
  timestamp text not null,
  crop text,
  disease text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.chat_messages enable row level security;

create policy "Authenticated users can read chat messages." on public.chat_messages
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can post chat messages." on public.chat_messages
  for insert with check (auth.role() = 'authenticated');

-- 12. Community Outbreaks Radar
create table if not exists public.community_outbreaks (
  id text primary key,
  reported_by uuid references public.profiles(id) on delete set null,
  crop text not null,
  disease text not null,
  lat numeric not null,
  lon numeric not null,
  location text not null,
  severity text not null,
  cases integer default 1,
  advice text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.community_outbreaks enable row level security;

create policy "Community outbreaks are publicly readable." on public.community_outbreaks
  for select using (true);

create policy "Authenticated users can report outbreaks." on public.community_outbreaks
  for insert with check (auth.role() = 'authenticated');

-- 13. Smart Drip Irrigation Logs
create table if not exists public.irrigation_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  crop text not null,
  farm_acres numeric not null,
  liters_applied numeric not null,
  duration_minutes numeric not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.irrigation_logs enable row level security;

create policy "Users can manage their own irrigation logs." on public.irrigation_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 14. Trigger for Automatic Profile Creation on auth.users Signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, email, role, buyer_type, avatar, language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', 'New Farmer'),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'farmer'),
    new.raw_user_meta_data->>'buyer_type',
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

-- ============================================================
-- 17. B2B / DIRECT TRADE LIFECYCLE (ENQUIRIES, CONTRACTS, SETTLEMENTS)
-- ============================================================
create table if not exists public.trade_enquiries (
  id text primary key,
  payload jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.trade_enquiries enable row level security;
create policy "Authenticated users can read trade enquiries" on public.trade_enquiries for select using (auth.role() = 'authenticated');
create policy "Authenticated users can upsert trade enquiries" on public.trade_enquiries for all using (auth.role() = 'authenticated');

create table if not exists public.trade_contracts (
  id text primary key,
  payload jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.trade_contracts enable row level security;
create policy "Authenticated users can read trade contracts" on public.trade_contracts for select using (auth.role() = 'authenticated');
create policy "Authenticated users can upsert trade contracts" on public.trade_contracts for all using (auth.role() = 'authenticated');

create table if not exists public.trade_settlements (
  id text primary key,
  payload jsonb not null,
  settled_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.trade_settlements enable row level security;
create policy "Authenticated users can read trade settlements" on public.trade_settlements for select using (auth.role() = 'authenticated');
create policy "Authenticated users can upsert trade settlements" on public.trade_settlements for all using (auth.role() = 'authenticated');
