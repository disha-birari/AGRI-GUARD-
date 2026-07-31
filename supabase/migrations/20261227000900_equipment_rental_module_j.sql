-- =====================================================================
-- AgriGuard Migration: 20261227000900_equipment_rental_module_j.sql
-- Module J: Equipment Rental (Krishi-Share)
-- =====================================================================

create table if not exists public.equipment (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  category text not null check (category in ('tractor', 'rotavator', 'harvester', 'sprayer', 'drone', 'other')),
  rate_type text not null check (rate_type in ('hourly', 'daily', 'per_acre')),
  rate_inr numeric(12,2) not null check (rate_inr > 0),
  location_label text not null,
  lat numeric(9,6),
  lon numeric(9,6),
  service_radius_km numeric(6,1) not null default 25 check (service_radius_km > 0),
  owner_verified boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_equipment_owner on public.equipment (owner_id);
create index if not exists idx_equipment_category on public.equipment (category);
alter table public.equipment enable row level security;
create policy "Active equipment publicly readable" on public.equipment for select using (active or owner_id = (select auth.uid()) or public.is_admin());
create policy "Owners manage own equipment" on public.equipment for all using (owner_id = (select auth.uid()) or public.is_admin()) with check (owner_id = (select auth.uid()) or public.is_admin());

create table if not exists public.equipment_availability (
  id uuid default gen_random_uuid() primary key,
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  status text not null check (status in ('available', 'blocked', 'booked')) default 'booked',
  check (end_date >= start_date)
);

create index if not exists idx_equipment_avail_eq on public.equipment_availability (equipment_id, start_date, end_date);
alter table public.equipment_availability enable row level security;
create policy "Availability publicly readable" on public.equipment_availability for select using (true);

create table if not exists public.rental_bookings (
  id uuid default gen_random_uuid() primary key,
  equipment_id uuid not null references public.equipment(id) on delete restrict,
  renter_id uuid not null references public.profiles(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  start_date date not null,
  end_date date not null,
  units numeric(10,2) not null check (units > 0),
  total_inr numeric(14,2) not null check (total_inr > 0),
  status text not null check (status in ('requested', 'accepted', 'confirmed', 'dispatched', 'returned', 'disputed', 'cancelled')) default 'requested',
  damage_notes text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  check (end_date >= start_date)
);

create index if not exists idx_rental_bookings_renter on public.rental_bookings (renter_id);
create index if not exists idx_rental_bookings_owner on public.rental_bookings (owner_id);
alter table public.rental_bookings enable row level security;
create policy "Rental participants and admins read bookings" on public.rental_bookings
  for select using (renter_id = (select auth.uid()) or owner_id = (select auth.uid()) or public.is_admin());

create table if not exists public.rental_payments (
  id uuid default gen_random_uuid() primary key,
  booking_id uuid not null references public.rental_bookings(id) on delete restrict,
  amount_inr numeric(14,2) not null check (amount_inr > 0),
  payment_status text not null check (payment_status in ('pending', 'webhook_verified_paid', 'refunded')) default 'pending',
  provider_ref text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.rental_payments enable row level security;
create policy "Participants read rental payments" on public.rental_payments
  for select using (
    exists (select 1 from public.rental_bookings b where b.id = booking_id and (b.renter_id = (select auth.uid()) or b.owner_id = (select auth.uid()) or public.is_admin()))
  );

create table if not exists public.rental_reviews (
  id uuid default gen_random_uuid() primary key,
  booking_id uuid not null unique references public.rental_bookings(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.rental_reviews enable row level security;
create policy "Rental reviews publicly readable" on public.rental_reviews for select using (true);
