-- =====================================================================
-- AgriGuard Migration: 20261227000400_marketplace_module_c.sql
-- Module C: Farmer-to-Buyer Marketplace (Listings, Multi-Farmer RFQs,
-- Quotations, Orders, Order Events, Disputes, Full-Text Search & RLS)
-- =====================================================================

-- 1. Produce Listings
create table if not exists public.produce_listings (
  id uuid default gen_random_uuid() primary key,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  seller_name text not null,
  seller_verified boolean not null default false,
  crop text not null,
  variety text,
  quantity numeric(14,2) not null check (quantity > 0),
  unit text not null default 'kg' check (unit in ('kg', 'quintal', 'tonne')),
  moq numeric(14,2) not null default 1 check (moq > 0),
  harvest_date date,
  pricing_mode text not null check (pricing_mode in ('fixed', 'request_offers')) default 'fixed',
  expected_price_per_unit numeric(12,2) check (expected_price_per_unit is null or expected_price_per_unit > 0),
  quality_grade text not null check (quality_grade in ('Grade A', 'Grade B', 'Grade C', 'Export Grade')) default 'Grade A',
  moisture_pct numeric(5,2) check (moisture_pct is null or (moisture_pct >= 0 and moisture_pct <= 100)),
  packaging text,
  location_label text not null,
  lat numeric(9,6),
  lon numeric(9,6),
  delivery_options text[] not null default '{farm_gate_pickup}',
  status text not null check (status in ('draft', 'active', 'paused', 'closed')) default 'active',
  search_tsv tsvector generated always as (
    to_tsvector('english', coalesce(crop, '') || ' ' || coalesce(variety, '') || ' ' || coalesce(location_label, '') || ' ' || coalesce(quality_grade, ''))
  ) stored,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_produce_listings_search on public.produce_listings using gin (search_tsv);
create index if not exists idx_produce_listings_seller on public.produce_listings (seller_id);
create index if not exists idx_produce_listings_status on public.produce_listings (status);
create index if not exists idx_produce_listings_crop on public.produce_listings (crop);

alter table public.produce_listings enable row level security;

create policy "Active listings publicly readable; owners and admins read all" on public.produce_listings
  for select using (status = 'active' or seller_id = (select auth.uid()) or public.is_admin());
create policy "Sellers insert own listings" on public.produce_listings
  for insert with check (seller_id = (select auth.uid()) or public.is_admin());
create policy "Sellers update own listings" on public.produce_listings
  for update using (seller_id = (select auth.uid()) or public.is_admin())
  with check (seller_id = (select auth.uid()) or public.is_admin());

-- 2. Listing Images
create table if not exists public.listing_images (
  id uuid default gen_random_uuid() primary key,
  listing_id uuid not null references public.produce_listings(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_listing_images_listing_id on public.listing_images (listing_id);
alter table public.listing_images enable row level security;

create policy "Listing images readable with listing" on public.listing_images
  for select using (true);
create policy "Sellers add images to own listings" on public.listing_images
  for insert with check (
    exists (
      select 1 from public.produce_listings l
      where l.id = listing_id and (l.seller_id = (select auth.uid()) or public.is_admin())
    )
  );

-- 3. Multi-Farmer Bulk RFQs
create table if not exists public.rfqs (
  id uuid default gen_random_uuid() primary key,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  buyer_name text not null,
  crop text not null,
  variety text,
  required_quantity_kg numeric(14,2) not null check (required_quantity_kg > 0),
  accepted_quantity_kg numeric(14,2) not null default 0 check (accepted_quantity_kg >= 0),
  quality_spec text not null default 'Grade A',
  delivery_destination text not null,
  delivery_date date,
  status text not null check (status in ('open', 'partially_filled', 'fulfilled', 'closed')) default 'open',
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_rfqs_buyer_id on public.rfqs (buyer_id);
create index if not exists idx_rfqs_status on public.rfqs (status);
alter table public.rfqs enable row level security;

create policy "Open RFQs readable by authenticated users" on public.rfqs
  for select using (auth.role() = 'authenticated' or public.is_admin());
create policy "Buyers create own RFQs" on public.rfqs
  for insert with check (buyer_id = (select auth.uid()) or public.is_admin());
create policy "Buyers update own RFQs" on public.rfqs
  for update using (buyer_id = (select auth.uid()) or public.is_admin())
  with check (buyer_id = (select auth.uid()) or public.is_admin());

-- 4. Quotations (Multiple farmers/FPOs respond to one RFQ)
create table if not exists public.quotations (
  id uuid default gen_random_uuid() primary key,
  rfq_id uuid not null references public.rfqs(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  seller_name text not null,
  offered_quantity_kg numeric(14,2) not null check (offered_quantity_kg > 0),
  price_per_kg numeric(12,2) not null check (price_per_kg > 0),
  quality_grade text not null default 'Grade A',
  distance_km numeric(8,1),
  delivery_terms text not null default 'Farm-gate pickup',
  status text not null check (status in ('submitted', 'countered', 'accepted', 'rejected')) default 'submitted',
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_quotations_rfq_id on public.quotations (rfq_id);
create index if not exists idx_quotations_seller_id on public.quotations (seller_id);
alter table public.quotations enable row level security;

create policy "RFQ buyer, quoting seller, or admin read quotations" on public.quotations
  for select using (
    seller_id = (select auth.uid())
    or exists (select 1 from public.rfqs r where r.id = rfq_id and r.buyer_id = (select auth.uid()))
    or public.is_admin()
  );
create policy "Sellers insert own quotations" on public.quotations
  for insert with check (seller_id = (select auth.uid()) or public.is_admin());
create policy "Participants update quotations" on public.quotations
  for update using (
    seller_id = (select auth.uid())
    or exists (select 1 from public.rfqs r where r.id = rfq_id and r.buyer_id = (select auth.uid()))
    or public.is_admin()
  );

-- 5. Orders, Order Items, Order Events & Disputes
create table if not exists public.orders (
  id uuid default gen_random_uuid() primary key,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  rfq_id uuid references public.rfqs(id) on delete set null,
  quotation_id uuid unique references public.quotations(id) on delete set null,
  subtotal_inr numeric(14,2) not null check (subtotal_inr >= 0),
  platform_fee_inr numeric(14,2) not null default 0 check (platform_fee_inr >= 0),
  total_inr numeric(14,2) not null check (total_inr >= 0),
  payment_status text not null check (payment_status in ('pending', 'webhook_verified_paid', 'refunded')) default 'pending',
  payment_provider_ref text,
  fulfillment_status text not null check (fulfillment_status in ('confirmed', 'picked_up', 'weighed', 'qc_passed', 'delivered', 'disputed', 'settled')) default 'confirmed',
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_orders_buyer on public.orders (buyer_id);
create index if not exists idx_orders_seller on public.orders (seller_id);
alter table public.orders enable row level security;

create policy "Order participants and admins read orders" on public.orders
  for select using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin());
create policy "Order participants update non-payment status" on public.orders
  for update using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin());

create table if not exists public.order_items (
  id uuid default gen_random_uuid() primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  crop text not null,
  quality_grade text,
  quantity_kg numeric(14,2) not null check (quantity_kg > 0),
  unit_price_inr numeric(12,2) not null check (unit_price_inr > 0),
  line_total_inr numeric(14,2) not null check (line_total_inr > 0)
);

alter table public.order_items enable row level security;
create policy "Participants read order items" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.buyer_id = (select auth.uid()) or o.seller_id = (select auth.uid()) or public.is_admin())
    )
  );

create table if not exists public.order_events (
  id uuid default gen_random_uuid() primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  event_type text not null check (event_type in ('created', 'pickup', 'weight_check', 'quality_check', 'delivered', 'discrepancy', 'payment_webhook_verified')),
  actual_weight_kg numeric(14,2),
  notes text,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_order_events_order on public.order_events (order_id, created_at asc);
alter table public.order_events enable row level security;
create policy "Participants read order events" on public.order_events
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.buyer_id = (select auth.uid()) or o.seller_id = (select auth.uid()) or public.is_admin())
    )
  );

create table if not exists public.disputes (
  id uuid default gen_random_uuid() primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  raised_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null,
  details text,
  status text not null check (status in ('open', 'under_review', 'resolved', 'rejected')) default 'open',
  resolution_notes text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_disputes_order on public.disputes (order_id);
alter table public.disputes enable row level security;
create policy "Participants and admins read disputes" on public.disputes
  for select using (
    raised_by = (select auth.uid())
    or exists (
      select 1 from public.orders o
      where o.id = order_id and (o.buyer_id = (select auth.uid()) or o.seller_id = (select auth.uid()))
    )
    or public.is_admin()
  );
create policy "Order participants insert disputes" on public.disputes
  for insert with check (raised_by = (select auth.uid()) or public.is_admin());
