-- GRIDWISE AI — Supabase Postgres Schema
-- Run this in your Supabase SQL Editor, then set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env

create extension if not exists "pgcrypto";

-- 1. Users / Consumer Profiles
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email_or_phone text not null,
  reference_no text default '',
  city text not null default 'Lahore',
  provider text not null default 'LESCO',
  last_month_units integer not null default 0,
  last_month_bill_pkr integer not null default 0,
  last_meter_reading integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Meter Readings
create table if not exists public.readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  reading_date date not null default current_date,
  prev_reading integer not null,
  curr_reading integer not null,
  units integer generated always as (greatest(0, curr_reading - prev_reading)) stored,
  source text not null default 'Manual',
  created_at timestamptz not null default now()
);

-- 3. Calculated / Scanned Bills
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  reading_id uuid references public.readings(id) on delete set null,
  billing_date date not null default current_date,
  provider text not null default 'LESCO',
  tariff_category text not null default 'A-1a(01)',
  units integer not null,
  bill_pkr integer not null,
  arrears_pkr integer not null default 0,
  source text not null default 'Manual',
  created_at timestamptz not null default now()
);

-- Row Level Security
alter table public.users enable row level security;
alter table public.readings enable row level security;
alter table public.bills enable row level security;

create policy "Users view own profile" on public.users
  for select using (auth.uid() = id);
create policy "Users update own profile" on public.users
  for update using (auth.uid() = id);
create policy "Users insert own profile" on public.users
  for insert with check (auth.uid() = id);

create policy "Users manage own readings" on public.readings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own bills" on public.bills
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
