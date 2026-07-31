-- =====================================================================
-- AgriGuard Migration: 20261227001100_logistics_delivery_module_l.sql
-- Module L: Logistics & Delivery Tracking
-- =====================================================================

create table if not exists public.transporters (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  company_name text not null,
  contact_phone text,
  verified boolean not null default false,
  rating_avg numeric(3,2) not null default 0,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.transporters enable row level security;
create policy "Transporters readable by authenticated" on public.transporters for select using (auth.role() = 'authenticated' or public.is_admin());

create table if not exists public.vehicles (
  id uuid default gen_random_uuid() primary key,
  transporter_id uuid not null references public.transporters(id) on delete cascade,
  vehicle_type text not null check (vehicle_type in ('mini_truck', 'tempo', 'pickup_van', 'lcv', 'reefer', 'trailer')),
  registration_no text not null,
  capacity_kg numeric(12,2) not null check (capacity_kg > 0),
  driver_name text,
  driver_phone text,
  active boolean not null default true
);

alter table public.vehicles enable row level security;
create policy "Vehicles readable by authenticated" on public.vehicles for select using (auth.role() = 'authenticated' or public.is_admin());

create table if not exists public.shipments (
  id uuid default gen_random_uuid() primary key,
  requester_id uuid not null references public.profiles(id) on delete restrict,
  order_id text,
  pickup_address text not null,
  delivery_address text not null,
  distance_km numeric(8,1) check (distance_km is null or distance_km >= 0),
  vehicle_type text not null,
  required_capacity_kg numeric(12,2) not null check (required_capacity_kg > 0),
  assigned_vehicle_id uuid references public.vehicles(id) on delete set null,
  pickup_weight_kg numeric(12,2),
  delivery_weight_kg numeric(12,2),
  pod_photo_url text,
  status text not null check (status in (
    'requested', 'quoted', 'assigned', 'picked_up', 'in_transit',
    'delivered', 'delayed', 'damaged', 'discrepancy'
  )) default 'requested',
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_shipments_requester on public.shipments (requester_id);
alter table public.shipments enable row level security;
create policy "Requesters and admins read shipments" on public.shipments
  for select using (requester_id = (select auth.uid()) or public.is_admin());

create table if not exists public.transport_quotes (
  id uuid default gen_random_uuid() primary key,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  transporter_id uuid not null references public.transporters(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  quoted_cost_inr numeric(12,2) not null check (quoted_cost_inr > 0),
  eta_hours numeric(6,1),
  status text not null check (status in ('submitted', 'accepted', 'rejected')) default 'submitted',
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.transport_quotes enable row level security;
create policy "Shipment participants read transport quotes" on public.transport_quotes
  for select using (
    exists (select 1 from public.shipments s where s.id = shipment_id and (s.requester_id = (select auth.uid()) or public.is_admin()))
  );

create table if not exists public.shipment_events (
  id uuid default gen_random_uuid() primary key,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  event_type text not null check (event_type in ('requested', 'assigned', 'picked_up', 'in_transit', 'delivered', 'delayed', 'damaged', 'discrepancy')),
  notes text,
  photo_url text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_shipment_events_shipment on public.shipment_events (shipment_id, created_at asc);
alter table public.shipment_events enable row level security;
create policy "Shipment participants read events" on public.shipment_events
  for select using (
    exists (select 1 from public.shipments s where s.id = shipment_id and (s.requester_id = (select auth.uid()) or public.is_admin()))
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.shipments;
    alter publication supabase_realtime add table public.shipment_events;
  end if;
exception when others then
  null;
end $$;
