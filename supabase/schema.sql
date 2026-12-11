-- Smart Lost and Found Management System
-- Supabase PostgreSQL Schema
-- Run this script in the Supabase SQL Editor before deploying.

create extension if not exists "pgcrypto";

-- 1. Users table
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) >= 2 and char_length(full_name) <= 100),
  email text not null unique,
  password_hash text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  phone text not null default '',
  department text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_email on public.users (email);

-- 2. Lost Items table
create table if not exists public.lost_items (
  id uuid primary key default gen_random_uuid(),
  item_name text not null check (char_length(item_name) <= 120),
  category text not null check (
    category in (
      'ID Card / Documents',
      'Electronics',
      'Wallet / Purse',
      'Keys',
      'Bag / Backpack',
      'Watch / Jewelry',
      'Books / Stationery',
      'Clothing / Accessories',
      'Other'
    )
  ),
  description text not null check (char_length(description) <= 2000),
  lost_date date not null,
  lost_location text not null check (char_length(lost_location) <= 200),
  image_url text not null default '',
  status text not null default 'open' check (status in ('open', 'matched', 'claimed', 'returned', 'flagged', 'closed')),
  reported_by uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lost_items_category_status on public.lost_items (category, status, lost_date desc);
create index if not exists idx_lost_items_reporter on public.lost_items (reported_by, created_at desc);

-- 3. Found Items table
create table if not exists public.found_items (
  id uuid primary key default gen_random_uuid(),
  item_name text not null check (char_length(item_name) <= 120),
  category text not null check (
    category in (
      'ID Card / Documents',
      'Electronics',
      'Wallet / Purse',
      'Keys',
      'Bag / Backpack',
      'Watch / Jewelry',
      'Books / Stationery',
      'Clothing / Accessories',
      'Other'
    )
  ),
  description text not null check (char_length(description) <= 2000),
  found_date date not null,
  found_location text not null check (char_length(found_location) <= 200),
  image_url text not null default '',
  status text not null default 'open' check (status in ('open', 'matched', 'claimed', 'returned', 'flagged', 'closed')),
  reported_by uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_found_items_category_status on public.found_items (category, status, found_date desc);
create index if not exists idx_found_items_reporter on public.found_items (reported_by, created_at desc);

-- 4. Match Results table
create table if not exists public.match_results (
  id uuid primary key default gen_random_uuid(),
  lost_item_id uuid not null references public.lost_items(id) on delete cascade,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  name_score numeric(5, 4) not null check (name_score >= 0 and name_score <= 1),
  category_score numeric(5, 4) not null check (category_score >= 0 and category_score <= 1),
  description_score numeric(5, 4) not null check (description_score >= 0 and description_score <= 1),
  location_score numeric(5, 4) not null check (location_score >= 0 and location_score <= 1),
  combined_score numeric(5, 4) not null check (combined_score >= 0 and combined_score <= 1),
  match_status text not null default 'Match Found',
  algorithm_version text not null default 'Weighted-Metadata-Text-v1',
  triggered_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lost_item_id, found_item_id)
);

create index if not exists idx_match_results_score on public.match_results (combined_score desc);

-- 5. Claims table
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('lost', 'found')),
  lost_item_id uuid references public.lost_items(id) on delete cascade,
  found_item_id uuid references public.found_items(id) on delete cascade,
  claimant_id uuid not null references public.users(id) on delete cascade,
  proof_of_ownership text not null check (char_length(proof_of_ownership) >= 10 and char_length(proof_of_ownership) <= 2000),
  contact_info text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'returned')),
  admin_remarks text not null default '',
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_claims_claimant on public.claims (claimant_id, created_at desc);
create index if not exists idx_claims_status on public.claims (status, created_at desc);

-- 6. Notifications table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'system' check (type in ('claim', 'match', 'system')),
  related_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications (user_id, is_read, created_at desc);

-- 7. Supabase Storage Bucket for Uploaded Item Images
insert into storage.buckets (id, name, public)
values ('item-images', 'item-images', true)
on conflict (id) do nothing;
