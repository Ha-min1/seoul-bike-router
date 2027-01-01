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
