-- =====================================================================
-- AgriGuard Migration: 20261227001200_payments_invoices_disputes_module_m.sql
-- Module M: Payments, Invoices, Refunds, Disputes & Financial Event Log
-- Uses provider-supported checkout + signed webhooks (no custom wallet/escrow)
-- =====================================================================

create table if not exists public.payments (
  id uuid default gen_random_uuid() primary key,
  order_id text not null,
  payer_id uuid not null references public.profiles(id) on delete restrict,
  payee_id uuid not null references public.profiles(id) on delete restrict,
  idempotency_key text not null unique,
  provider text not null check (provider in ('razorpay', 'cashfree', 'sandbox')) default 'sandbox',
  provider_order_id text,
  provider_payment_id text,
  payment_term text not null check (payment_term in ('full', 'advance', 'balance')) default 'full',
  gross_amount_inr numeric(14,2) not null check (gross_amount_inr > 0),
  platform_fee_inr numeric(14,2) not null default 0 check (platform_fee_inr >= 0),
  net_amount_inr numeric(14,2) not null check (net_amount_inr >= 0),
  status text not null check (status in ('created', 'pending', 'webhook_verified_paid', 'failed', 'refunded')) default 'created',
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_payments_order on public.payments (order_id);
create index if not exists idx_payments_payer on public.payments (payer_id);
create index if not exists idx_payments_payee on public.payments (payee_id);
alter table public.payments enable row level security;
create policy "Payment participants and admins read payments" on public.payments
  for select using (payer_id = (select auth.uid()) or payee_id = (select auth.uid()) or public.is_admin());

create table if not exists public.refunds (
  id uuid default gen_random_uuid() primary key,
  payment_id uuid not null references public.payments(id) on delete restrict,
  idempotency_key text not null unique,
  amount_inr numeric(14,2) not null check (amount_inr > 0),
  reason text not null,
  status text not null check (status in ('requested', 'processing', 'processed', 'failed')) default 'requested',
  provider_refund_id text,
  created_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.refunds enable row level security;
create policy "Participants and admins read refunds" on public.refunds
  for select using (
    exists (
      select 1 from public.payments p
      where p.id = payment_id and (p.payer_id = (select auth.uid()) or p.payee_id = (select auth.uid()) or public.is_admin())
    )
  );

create table if not exists public.invoices (
  id uuid default gen_random_uuid() primary key,
  invoice_number text not null unique,
  order_id text not null,
  payment_id uuid references public.payments(id) on delete set null,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  subtotal_inr numeric(14,2) not null check (subtotal_inr >= 0),
  platform_fee_inr numeric(14,2) not null default 0 check (platform_fee_inr >= 0),
  total_inr numeric(14,2) not null check (total_inr >= 0),
  issued_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.invoices enable row level security;
create policy "Invoice participants and admins read invoices" on public.invoices
  for select using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin());

create table if not exists public.payment_disputes (
  id uuid default gen_random_uuid() primary key,
  order_id text not null,
  raised_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null,
  details text,
  evidence_urls text[] not null default '{}',
  status text not null check (status in ('open', 'under_review', 'resolved_refund', 'resolved_release', 'rejected')) default 'open',
  resolution_notes text,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc'::text, now()),
  resolved_at timestamptz
);

alter table public.payment_disputes enable row level security;
create policy "Dispute participants and admins read disputes" on public.payment_disputes
  for select using (raised_by = (select auth.uid()) or public.is_admin());

-- Append-only immutable financial event log
create table if not exists public.financial_event_log (
  id uuid default gen_random_uuid() primary key,
  entity_type text not null,
  entity_id text not null,
  event_type text not null,
  idempotency_key text,
  amount_inr numeric(14,2),
  actor_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_fin_events_entity on public.financial_event_log (entity_type, entity_id, created_at desc);
alter table public.financial_event_log enable row level security;
create policy "Admins read financial event log" on public.financial_event_log
  for select using (public.is_admin());
