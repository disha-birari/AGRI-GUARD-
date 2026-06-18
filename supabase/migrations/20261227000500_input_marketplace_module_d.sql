-- =====================================================================
-- AgriGuard Migration: 20261227000500_input_marketplace_module_d.sql
-- Module D: Seller & Agricultural-Input Marketplace (Separate from Produce)
-- =====================================================================

-- 1. Seller Stores
create table if not exists public.seller_stores (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  shop_name text not null,
  address text,
  licence_number text,
  verified boolean not null default false,
  serviceable_pincodes text[] not null default '{}',
  rating numeric(3,2) not null default 0,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_seller_stores_owner on public.seller_stores (owner_id);
alter table public.seller_stores enable row level security;
create policy "Stores publicly readable; owners manage own" on public.seller_stores
  for select using (true);
create policy "Owners insert own stores" on public.seller_stores
  for insert with check (owner_id = (select auth.uid()) or public.is_admin());
create policy "Owners update own stores" on public.seller_stores
  for update using (owner_id = (select auth.uid()) or public.is_admin())
  with check (owner_id = (select auth.uid()) or public.is_admin());

-- 2. Input Products (with mandatory chemical safety fields & FTS index)
create table if not exists public.products (
  id uuid default gen_random_uuid() primary key,
  store_id uuid not null references public.seller_stores(id) on delete cascade,
  category text not null check (category in (
    'seeds', 'fertilisers', 'crop_protection', 'organic_bio',
    'drip_equipment', 'pumps_pipes_tools', 'machinery', 'packaging_storage'
  )),
  brand text not null,
  name text not null,
  crops_supported text[] not null default '{}',
  active_ingredient text,
  registration_number text,
  permitted_uses text[] not null default '{}',
  safety_warnings text[] not null default '{}',
  label_doc_url text,
  usage_instructions text,
  search_tsv tsvector generated always as (
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(brand, '') || ' ' || coalesce(active_ingredient, '') || ' ' || coalesce(category, ''))
  ) stored,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_products_search on public.products using gin (search_tsv);
create index if not exists idx_products_store on public.products (store_id);
create index if not exists idx_products_category on public.products (category);
alter table public.products enable row level security;
create policy "Products publicly readable" on public.products for select using (true);
create policy "Store owners insert products" on public.products
  for insert with check (
    exists (select 1 from public.seller_stores s where s.id = store_id and (s.owner_id = (select auth.uid()) or public.is_admin()))
  );

-- 3. Product Variants & Inventory
create table if not exists public.product_variants (
  id uuid default gen_random_uuid() primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  pack_size text not null,
  unit_price_inr numeric(12,2) not null check (unit_price_inr > 0),
  barcode_sku text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create table if not exists public.inventory (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  stock_qty integer not null default 0 check (stock_qty >= 0),
  reserved_qty integer not null default 0 check (reserved_qty >= 0),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;
create policy "Variants publicly readable" on public.product_variants for select using (true);
create policy "Inventory publicly readable" on public.inventory for select using (true);

-- 4. Carts & Cart Items
create table if not exists public.carts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create table if not exists public.cart_items (
  id uuid default gen_random_uuid() primary key,
  cart_id uuid not null references public.carts(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  unique (cart_id, variant_id)
);

alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
create policy "Users manage own cart" on public.carts
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users manage own cart items" on public.cart_items
  for all using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));

-- 5. Purchase Orders & Returns
create table if not exists public.purchase_orders (
  id uuid default gen_random_uuid() primary key,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  store_id uuid references public.seller_stores(id) on delete set null,
  items jsonb not null default '[]'::jsonb,
  total_inr numeric(14,2) not null check (total_inr >= 0),
  delivery_pincode text,
  payment_status text not null check (payment_status in ('pending', 'webhook_verified_paid', 'refunded')) default 'pending',
  status text not null check (status in ('placed', 'dispatched', 'delivered', 'cancelled')) default 'placed',
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_purchase_orders_buyer on public.purchase_orders (buyer_id);
alter table public.purchase_orders enable row level security;
create policy "Buyers and store owners read purchase orders" on public.purchase_orders
  for select using (
    buyer_id = (select auth.uid())
    or exists (select 1 from public.seller_stores s where s.id = store_id and s.owner_id = (select auth.uid()))
    or public.is_admin()
  );
create policy "Buyers insert own purchase orders" on public.purchase_orders
  for insert with check (buyer_id = (select auth.uid()) or public.is_admin());

create table if not exists public.returns (
  id uuid default gen_random_uuid() primary key,
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  reason text not null,
  status text not null check (status in ('requested', 'approved', 'rejected', 'refunded')) default 'requested',
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.returns enable row level security;
create policy "Participants and admins manage returns" on public.returns
  for select using (buyer_id = (select auth.uid()) or public.is_admin());
create policy "Buyers request returns" on public.returns
  for insert with check (buyer_id = (select auth.uid()) or public.is_admin());
