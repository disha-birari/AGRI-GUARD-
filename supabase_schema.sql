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
-- 17. B2B / DIRECT TRADE LIFECYCLE (RELATIONAL SCHEMA, RLS, LEDGER & AUDIT)
-- ============================================================
-- See versioned migration: supabase/migrations/20261227000100_relational_trade_and_audit.sql

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

create table if not exists public.trade_enquiries (
  id text primary key,
  batch_id text references public.direct_batches(id) on delete set null,
  buyer_id text not null,
  buyer_name text not null,
  buyer_type text not null check (buyer_type in ('Wholesaler', 'Retailer', 'Restaurant', 'Exporter', 'Dealer', 'Society')),
  seller_id text not null default 'any',
  seller_name text not null default 'Verified Grower',
  crop text not null,
  quantity_kg numeric(14,2) not null check (quantity_kg > 0),
  target_price_per_kg numeric(12,2) not null check (target_price_per_kg > 0),
  quoted_price_per_kg numeric(12,2) check (quoted_price_per_kg is null or quoted_price_per_kg > 0),
  payment_terms text not null default 'Escrow 100% on Delivery',
  delivery_location text not null,
  status text not null check (status in ('Enquiry Sent', 'Quoted', 'Negotiating', 'Contract Signed', 'Rejected')) default 'Enquiry Sent',
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_trade_enquiries_buyer_id on public.trade_enquiries (buyer_id);
create index if not exists idx_trade_enquiries_seller_id on public.trade_enquiries (seller_id);
create index if not exists idx_trade_enquiries_batch_id on public.trade_enquiries (batch_id);
create index if not exists idx_trade_enquiries_status on public.trade_enquiries (status);
create index if not exists idx_trade_enquiries_created_at on public.trade_enquiries (created_at desc);

alter table public.trade_enquiries enable row level security;
create policy "Participants and admins can read trade enquiries" on public.trade_enquiries
  for select using (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or seller_id = 'any' or public.is_admin());
create policy "Buyers can create their own enquiries" on public.trade_enquiries
  for insert with check (buyer_id = (select auth.uid())::text or public.is_admin());
create policy "Participants and admins can update trade enquiries" on public.trade_enquiries
  for update using (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or seller_id = 'any' or public.is_admin())
  with check (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or seller_id = 'any' or public.is_admin());

create table if not exists public.trade_negotiations (
  id text primary key,
  enquiry_id text not null references public.trade_enquiries(id) on delete cascade,
  actor text not null check (actor in ('buyer', 'seller')),
  actor_id text,
  actor_name text not null,
  price_per_kg numeric(12,2) not null check (price_per_kg > 0),
  quantity_kg numeric(14,2) not null check (quantity_kg > 0),
  message text not null,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_trade_negotiations_enquiry_id on public.trade_negotiations (enquiry_id, created_at asc);

alter table public.trade_negotiations enable row level security;
create policy "Participants can read trade negotiations" on public.trade_negotiations
  for select using (
    exists (
      select 1 from public.trade_enquiries e
      where e.id = enquiry_id
        and (e.buyer_id = (select auth.uid())::text or e.seller_id = (select auth.uid())::text or e.seller_id = 'any' or public.is_admin())
    )
  );
create policy "Participants can append trade negotiations" on public.trade_negotiations
  for insert with check (
    exists (
      select 1 from public.trade_enquiries e
      where e.id = enquiry_id
        and (e.buyer_id = (select auth.uid())::text or e.seller_id = (select auth.uid())::text or e.seller_id = 'any' or public.is_admin())
    )
  );

create table if not exists public.trade_contracts (
  id text primary key,
  enquiry_id text not null unique references public.trade_enquiries(id) on delete restrict,
  batch_id text references public.direct_batches(id) on delete set null,
  buyer_id text not null,
  buyer_name text not null,
  buyer_type text not null check (buyer_type in ('Wholesaler', 'Retailer', 'Restaurant', 'Exporter', 'Dealer', 'Society')),
  seller_id text not null,
  seller_name text not null,
  crop text not null,
  quantity_kg numeric(14,2) not null check (quantity_kg > 0),
  agreed_price_per_kg numeric(12,2) not null check (agreed_price_per_kg > 0),
  total_value_inr numeric(14,2) not null check (total_value_inr > 0),
  payment_terms text not null default 'Escrow 100% on Delivery',
  delivery_location text not null,
  order_status text not null check (order_status in ('Contract Signed', 'Dispatched', 'Delivered', 'Settled')) default 'Contract Signed',
  created_at timestamptz not null default timezone('utc'::text, now()),
  dispatched_at timestamptz,
  delivered_at timestamptz,
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_trade_contracts_buyer_id on public.trade_contracts (buyer_id);
create index if not exists idx_trade_contracts_seller_id on public.trade_contracts (seller_id);
create index if not exists idx_trade_contracts_status on public.trade_contracts (order_status);
create index if not exists idx_trade_contracts_created_at on public.trade_contracts (created_at desc);

alter table public.trade_contracts enable row level security;
create policy "Participants and admins can read trade contracts" on public.trade_contracts
  for select using (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or public.is_admin());
create policy "Participants and admins can insert trade contracts" on public.trade_contracts
  for insert with check (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or public.is_admin());
create policy "Participants and admins can update trade contracts" on public.trade_contracts
  for update using (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or public.is_admin())
  with check (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or public.is_admin());

create table if not exists public.trade_settlements (
  id text primary key,
  contract_id text not null unique references public.trade_contracts(id) on delete restrict,
  buyer_id text not null,
  buyer_name text not null,
  seller_id text not null,
  seller_name text not null,
  crop text not null,
  gross_amount_inr numeric(14,2) not null check (gross_amount_inr > 0),
  platform_fee_inr numeric(14,2) not null check (platform_fee_inr >= 0),
  net_seller_payout_inr numeric(14,2) not null check (net_seller_payout_inr >= 0),
  status text not null check (status in ('Settled')) default 'Settled',
  settled_at timestamptz not null default timezone('utc'::text, now()),
  constraint chk_settlement_math check (gross_amount_inr = platform_fee_inr + net_seller_payout_inr)
);

create index if not exists idx_trade_settlements_buyer_id on public.trade_settlements (buyer_id);
create index if not exists idx_trade_settlements_seller_id on public.trade_settlements (seller_id);
create index if not exists idx_trade_settlements_settled_at on public.trade_settlements (settled_at desc);

alter table public.trade_settlements enable row level security;
create policy "Participants and admins can read trade settlements" on public.trade_settlements
  for select using (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or public.is_admin());
create policy "Buyers and admins can create settlements" on public.trade_settlements
  for insert with check (buyer_id = (select auth.uid())::text or public.is_admin());

-- Append-Only Financial Transaction History Ledger
create table if not exists public.trade_transactions (
  id uuid default gen_random_uuid() primary key,
  contract_id text references public.trade_contracts(id) on delete restrict,
  enquiry_id text references public.trade_enquiries(id) on delete restrict,
  settlement_id text references public.trade_settlements(id) on delete restrict,
  buyer_id text not null,
  seller_id text not null,
  tx_type text not null check (tx_type in ('escrow_hold', 'escrow_release', 'platform_fee', 'seller_payout', 'refund')),
  amount_inr numeric(14,2) not null check (amount_inr >= 0),
  currency text not null default 'INR',
  reference_code text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_trade_transactions_contract_id on public.trade_transactions (contract_id);
create index if not exists idx_trade_transactions_buyer_id on public.trade_transactions (buyer_id);
create index if not exists idx_trade_transactions_seller_id on public.trade_transactions (seller_id);
create index if not exists idx_trade_transactions_created_at on public.trade_transactions (created_at desc);

alter table public.trade_transactions enable row level security;
create policy "Participants and admins can read trade transactions" on public.trade_transactions
  for select using (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or public.is_admin());
create policy "Participants and admins can append trade transactions" on public.trade_transactions
  for insert with check (buyer_id = (select auth.uid())::text or seller_id = (select auth.uid())::text or public.is_admin());

-- Immutable Audit Logs
create table if not exists public.audit_logs (
  id uuid default gen_random_uuid() primary key,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  actor_id text,
  actor_role text,
  before_state jsonb,
  after_state jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_audit_logs_entity on public.audit_logs (entity_type, entity_id, created_at desc);
create index if not exists idx_audit_logs_actor_id on public.audit_logs (actor_id, created_at desc);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

alter table public.audit_logs enable row level security;
create policy "Admins and actors can read audit logs" on public.audit_logs
  for select using (actor_id = (select auth.uid())::text or public.is_admin());
create policy "Authenticated users can insert audit logs" on public.audit_logs
  for insert with check ((select auth.role()) = 'authenticated');

create or replace function public.log_trade_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs (entity_type, entity_id, action, actor_id, before_state, after_state)
    values (tg_table_name, new.id::text, 'INSERT', (select auth.uid())::text, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs (entity_type, entity_id, action, actor_id, before_state, after_state)
    values (tg_table_name, new.id::text, 'UPDATE', (select auth.uid())::text, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.audit_logs (entity_type, entity_id, action, actor_id, before_state, after_state)
    values (tg_table_name, old.id::text, 'DELETE', (select auth.uid())::text, to_jsonb(old), null);
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_trade_enquiries_updated_at on public.trade_enquiries;
create trigger trg_trade_enquiries_updated_at
  before update on public.trade_enquiries
  for each row execute function public.set_updated_at();

drop trigger if exists trg_trade_contracts_updated_at on public.trade_contracts;
create trigger trg_trade_contracts_updated_at
  before update on public.trade_contracts
  for each row execute function public.set_updated_at();

drop trigger if exists trg_audit_trade_enquiries on public.trade_enquiries;
create trigger trg_audit_trade_enquiries
  after insert or update or delete on public.trade_enquiries
  for each row execute function public.log_trade_audit_event();

drop trigger if exists trg_audit_trade_contracts on public.trade_contracts;
create trigger trg_audit_trade_contracts
  after insert or update or delete on public.trade_contracts
  for each row execute function public.log_trade_audit_event();

drop trigger if exists trg_audit_trade_settlements on public.trade_settlements;
create trigger trg_audit_trade_settlements
  after insert or update or delete on public.trade_settlements
  for each row execute function public.log_trade_audit_event();

-- ============================================================
-- 18. MODULE A — IDENTITY, MULTI-ROLE & VERIFICATION
-- ============================================================
-- See versioned migration: supabase/migrations/20261227000200_identity_and_verification.sql
-- Adds: user_roles, business_profiles, agronomist_profiles,
--       verification_documents, and private 'verification-docs' storage bucket with RLS.
-- See versioned migration: supabase/migrations/20261227000300_farms_fields_crops_activities.sql
-- Adds: farms, fields, crop_cycles, farm_activities, alerts, and Realtime enrollment.
-- See versioned migration: supabase/migrations/20261227000400_marketplace_module_c.sql
-- Adds: produce_listings (FTS GIN), listing_images, rfqs, quotations, orders, order_items, order_events, disputes.
-- See versioned migration: supabase/migrations/20261227000500_input_marketplace_module_d.sql
-- Adds: seller_stores, products (FTS GIN), product_variants, inventory, carts, cart_items, purchase_orders, returns.
-- See versioned migration: supabase/migrations/20261227000600_crop_doctor_module_e.sql
-- Adds: diagnosis_cases, diagnosis_images, diagnosis_results, expert_reviews.
-- See versioned migration: supabase/migrations/20261227000700_expert_consultation_module_f.sql
-- Adds: expert_profiles, consultation_cases, case_messages, case_attachments (case-level RLS + Realtime).
-- See versioned migration: supabase/migrations/20261227000800_irrigation_soil_fertilizer_module_i.sql
-- Adds: soil_tests, crop_stages, fertilizer_plans, and extended irrigation_logs.
-- See versioned migration: supabase/migrations/20261227000900_equipment_rental_module_j.sql
-- Adds: equipment, equipment_availability, rental_bookings, rental_payments, rental_reviews.
-- See versioned migration: supabase/migrations/20261227001000_fpo_group_selling_module_k.sql
-- Adds: organizations, organization_members, aggregation_batches, batch_contributions, fpo_settlements.
-- See versioned migration: supabase/migrations/20261227001100_logistics_delivery_module_l.sql
-- Adds: transporters, vehicles, transport_quotes, shipments, shipment_events (Realtime enabled).
-- See versioned migration: supabase/migrations/20261227001200_payments_invoices_disputes_module_m.sql
-- Adds: payments, refunds, invoices, payment_disputes, financial_event_log (idempotent, signed webhooks).
-- See versioned migration: supabase/migrations/20261227001300_schemes_insurance_module_n.sql
-- Adds: gov_schemes (admin-approved CMS), insurance_policies.
-- See versioned migration: supabase/migrations/20261227000800_mandi_intelligence_module_g.sql
-- Adds: mandis, market_prices, price_history, favorite_markets.
