create schema if not exists bike_link;

create table if not exists bike_link.stations (
  id text primary key,
  name text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  rack_total integer not null check (rack_total >= 0),
  available_bikes integer not null check (available_bikes between 0 and rack_total),
  updated_at timestamptz not null default now()
);

create index if not exists stations_lat_lng_idx
  on bike_link.stations (lat, lng);

create table if not exists bike_link.saved_routes (
  id bigint generated always as identity primary key,
  name text not null,
  origin_lat double precision not null check (origin_lat between -90 and 90),
  origin_lng double precision not null check (origin_lng between -180 and 180),
  destination_lat double precision not null check (destination_lat between -90 and 90),
  destination_lng double precision not null check (destination_lng between -180 and 180),
  created_at timestamptz not null default now()
);

create index if not exists saved_routes_created_at_idx
  on bike_link.saved_routes (created_at desc);

create table if not exists public.bike_favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  station_id text not null,
  station_name text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now(),
  unique (user_id, station_id)
);

create index if not exists bike_favorites_user_created_idx
  on public.bike_favorites (user_id, created_at desc);

alter table public.bike_favorites enable row level security;

drop policy if exists "Users can view their bike favorites" on public.bike_favorites;
create policy "Users can view their bike favorites"
  on public.bike_favorites for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their bike favorites" on public.bike_favorites;
create policy "Users can insert their bike favorites"
  on public.bike_favorites for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their bike favorites" on public.bike_favorites;
create policy "Users can delete their bike favorites"
  on public.bike_favorites for delete
  using ((select auth.uid()) = user_id);

create table if not exists public.bike_user_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_consented boolean not null default true,
  consented_at timestamptz not null default now(),
  policy_version text not null default '1.0',
  updated_at timestamptz not null default now()
);

alter table public.bike_user_consents enable row level security;

drop policy if exists "Users can view their bike consent" on public.bike_user_consents;
create policy "Users can view their bike consent"
  on public.bike_user_consents for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their bike consent" on public.bike_user_consents;
create policy "Users can create their bike consent"
  on public.bike_user_consents for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their bike consent" on public.bike_user_consents;
create policy "Users can update their bike consent"
  on public.bike_user_consents for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
