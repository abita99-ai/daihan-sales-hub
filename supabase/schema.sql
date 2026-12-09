-- Daihan Scientific Global Sales Hub (Supabase Free-Tier Schema)
-- Run this in Supabase SQL Editor when connecting to a live Supabase project.

create table if not exists public.dsh_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  role text not null default 'reseller' check (role in ('admin', 'reseller')),
  tier text not null default 'Authorized' check (tier in ('Gold', 'Silver', 'Authorized')),
  country text not null default 'Global',
  status text not null default 'active' check (status in ('active', 'suspended')),
  must_change_password boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.dsh_categories (
  id text primary key,
  name text not null,
  description text,
  sort_order int not null default 0
);

create table if not exists public.dsh_series (
  id text primary key,
  category_id text not null references public.dsh_categories(id) on delete cascade,
  name text not null,
  tagline text,
  video_url text,
  video_script text,
  overview_bullets jsonb not null default '[]'::jsonb,
  models jsonb not null default '[]'::jsonb,
  images jsonb not null default '[]'::jsonb,
  is_new boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.dsh_faqs (
  id text primary key,
  series_id text not null references public.dsh_series(id) on delete cascade,
  question text not null,
  answer text not null,
  sort_order int not null default 0
);

create table if not exists public.dsh_flashcards (
  id text primary key,
  category_id text not null references public.dsh_categories(id) on delete cascade,
  term text not null,
  meaning text not null,
  example text not null
);

create table if not exists public.dsh_flashcard_progress (
  user_id uuid not null references public.dsh_profiles(id) on delete cascade,
  card_id text not null references public.dsh_flashcards(id) on delete cascade,
  status text not null check (status in ('review', 'known')),
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

create table if not exists public.dsh_analytics_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.dsh_profiles(id) on delete set null,
  user_email text,
  series_id text references public.dsh_series(id) on delete cascade,
  event_type text not null check (event_type in ('view_series', 'play_video', 'copy_overview', 'download_images')),
  created_at timestamptz not null default now()
);
