-- =====================================================================
-- AgriGuard Migration: 20261227000800_mandi_intelligence_module_g.sql
-- Module G: Mandi Prices, History, Favorites & Freshness Tracking
-- =====================================================================

create table if not exists public.mandis (
  id text primary key,
  name text not null,
  state text not null,
  district text not null,
  lat numeric(9,6) not null,
  lon numeric(9,6) not null,
  transport_rate_per_qtl_km numeric(8,2) not null default 1.60,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.mandis enable row level security;
create policy "Mandis publicly readable" on public.mandis for select using (true);

create table if not exists public.market_prices (
  id uuid default gen_random_uuid() primary key,
  mandi_id text not null references public.mandis(id) on delete cascade,
  crop text not null,
  variety text not null default 'FAQ',
  min_price numeric(12,2),
  modal_price numeric(12,2) not null check (modal_price > 0),
  max_price numeric(12,2),
  price_date date not null default current_date,
  source text not null default 'reference_apmc_baseline',
  ingested_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_market_prices_lookup on public.market_prices (crop, mandi_id, price_date desc);
alter table public.market_prices enable row level security;
create policy "Market prices publicly readable" on public.market_prices for select using (true);

create table if not exists public.price_history (
  id uuid default gen_random_uuid() primary key,
  mandi_id text not null references public.mandis(id) on delete cascade,
  crop text not null,
  variety text not null default 'FAQ',
  price_date date not null,
  min_price numeric(12,2),
  modal_price numeric(12,2) not null check (modal_price > 0),
  max_price numeric(12,2),
  source text not null default 'reference_apmc_baseline',
  unique (mandi_id, crop, variety, price_date)
);

create index if not exists idx_price_history_series on public.price_history (crop, mandi_id, price_date desc);
alter table public.price_history enable row level security;
create policy "Price history publicly readable" on public.price_history for select using (true);

create table if not exists public.favorite_markets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mandi_id text not null references public.mandis(id) on delete cascade,
  crop text not null,
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id, mandi_id, crop)
);

alter table public.favorite_markets enable row level security;
create policy "Users manage own favorite markets" on public.favorite_markets
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
