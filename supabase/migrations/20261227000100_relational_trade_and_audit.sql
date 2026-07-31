-- =====================================================================
-- AgriGuard Migration: 20261227000100_relational_trade_and_audit.sql
-- Purpose:
--   1. Replace opaque jsonb trade tables with normalized relational tables
--   2. Add append-only transaction history ledger (trade_transactions)
--   3. Add immutable audit logs (audit_logs) with automatic triggers
--   4. Enforce strict participant-scoped Row-Level Security (RLS)
--   5. Add indexes on foreign keys, status columns, and RLS predicates
-- =====================================================================

-- Ensure profiles supports commercial buyer roles and buyer_type
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'buyer_type'
  ) then
    alter table public.profiles add column buyer_type text
      check (buyer_type in ('Wholesaler', 'Retailer', 'Restaurant', 'Exporter', 'Dealer', 'Society'));
  end if;
end $$;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('farmer', 'buyer', 'expert', 'admin'));

-- Helper function for admin RLS checks (uses stable SQL function)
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

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

-- Drop legacy jsonb-only trade tables only if they have the old payload schema
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'trade_enquiries' and column_name = 'payload'
  ) then
    drop table if exists public.trade_settlements cascade;
    drop table if exists public.trade_contracts cascade;
    drop table if exists public.trade_enquiries cascade;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Trade Enquiries (RFQs)
-- ---------------------------------------------------------------------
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

drop trigger if exists trg_trade_enquiries_updated_at on public.trade_enquiries;
create trigger trg_trade_enquiries_updated_at
  before update on public.trade_enquiries
  for each row execute function public.set_updated_at();

alter table public.trade_enquiries enable row level security;

drop policy if exists "Authenticated users can read trade enquiries" on public.trade_enquiries;
drop policy if exists "Authenticated users can upsert trade enquiries" on public.trade_enquiries;

create policy "Participants and admins can read trade enquiries" on public.trade_enquiries
  for select using (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or seller_id = 'any'
    or public.is_admin()
  );

create policy "Buyers can create their own enquiries" on public.trade_enquiries
  for insert with check (
    buyer_id = (select auth.uid())::text
    or public.is_admin()
  );

create policy "Participants and admins can update trade enquiries" on public.trade_enquiries
  for update using (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or seller_id = 'any'
    or public.is_admin()
  )
  with check (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or seller_id = 'any'
    or public.is_admin()
  );

-- ---------------------------------------------------------------------
-- 2. Trade Negotiations (Threaded Offers / Counter-Offers)
-- ---------------------------------------------------------------------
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
        and (
          e.buyer_id = (select auth.uid())::text
          or e.seller_id = (select auth.uid())::text
          or e.seller_id = 'any'
          or public.is_admin()
        )
    )
  );

create policy "Participants can append trade negotiations" on public.trade_negotiations
  for insert with check (
    exists (
      select 1 from public.trade_enquiries e
      where e.id = enquiry_id
        and (
          e.buyer_id = (select auth.uid())::text
          or e.seller_id = (select auth.uid())::text
          or e.seller_id = 'any'
          or public.is_admin()
        )
    )
  );

-- ---------------------------------------------------------------------
-- 3. Trade Contracts & Order Fulfillment
-- ---------------------------------------------------------------------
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

drop trigger if exists trg_trade_contracts_updated_at on public.trade_contracts;
create trigger trg_trade_contracts_updated_at
  before update on public.trade_contracts
  for each row execute function public.set_updated_at();

alter table public.trade_contracts enable row level security;

drop policy if exists "Authenticated users can read trade contracts" on public.trade_contracts;
drop policy if exists "Authenticated users can upsert trade contracts" on public.trade_contracts;

create policy "Participants and admins can read trade contracts" on public.trade_contracts
  for select using (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or public.is_admin()
  );

create policy "Participants and admins can insert trade contracts" on public.trade_contracts
  for insert with check (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or public.is_admin()
  );

create policy "Participants and admins can update trade contracts" on public.trade_contracts
  for update using (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or public.is_admin()
  )
  with check (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or public.is_admin()
  );

-- ---------------------------------------------------------------------
-- 4. Trade Settlements (Escrow Payout Records)
-- ---------------------------------------------------------------------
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

drop policy if exists "Authenticated users can read trade settlements" on public.trade_settlements;
drop policy if exists "Authenticated users can upsert trade settlements" on public.trade_settlements;

create policy "Participants and admins can read trade settlements" on public.trade_settlements
  for select using (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or public.is_admin()
  );

create policy "Buyers and admins can create settlements" on public.trade_settlements
  for insert with check (
    buyer_id = (select auth.uid())::text
    or public.is_admin()
  );

-- ---------------------------------------------------------------------
-- 5. Append-Only Transaction History Ledger (trade_transactions)
-- ---------------------------------------------------------------------
create table if not exists public.trade_transactions (
  id uuid default gen_random_uuid() primary key,
  contract_id text references public.trade_contracts(id) on delete restrict,
  enquiry_id text references public.trade_enquiries(id) on delete restrict,
  settlement_id text references public.trade_settlements(id) on delete restrict,
  buyer_id text not null,
  seller_id text not null,
  tx_type text not null check (tx_type in (
    'escrow_hold',
    'escrow_release',
    'platform_fee',
    'seller_payout',
    'refund'
  )),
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

-- Read-only for participants/admin; no UPDATE/DELETE policy => append-only under RLS
create policy "Participants and admins can read trade transactions" on public.trade_transactions
  for select using (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or public.is_admin()
  );

create policy "Participants and admins can append trade transactions" on public.trade_transactions
  for insert with check (
    buyer_id = (select auth.uid())::text
    or seller_id = (select auth.uid())::text
    or public.is_admin()
  );

-- ---------------------------------------------------------------------
-- 6. Immutable Audit Logs (audit_logs)
-- ---------------------------------------------------------------------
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

-- Only admins and the acting user can inspect audit entries; append-only (no update/delete)
create policy "Admins and actors can read audit logs" on public.audit_logs
  for select using (
    actor_id = (select auth.uid())::text
    or public.is_admin()
  );

create policy "Authenticated users can insert audit logs" on public.audit_logs
  for insert with check (
    (select auth.role()) = 'authenticated'
  );

-- Generic trigger function to record immutable audit rows for trade tables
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
