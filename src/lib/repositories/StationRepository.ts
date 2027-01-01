import stationData from "@/data/stations.json";
import { Station } from "@/lib/models/Station";
import type { Coordinates } from "@/lib/types/geo";
import { getSupabaseClient } from "@/lib/supabase/client";

/** Optional inventory requirements for station lookups. */
export interface StationFilter {
  availableForRental?: boolean;
  availableForReturn?: boolean;
}

/** Reads station records and returns them ordered by proximity. */
export interface IStationRepository {
  /** Find stations within the given radius, nearest first. */
  findNearby(
    center: Coordinates,
    radiusMeters: number,
    filter?: StationFilter,
  ): Promise<Station[]>;
  /** Find up to k matching stations, nearest first. */
  findTopK(
    center: Coordinates,
    k: number,
    filter?: StationFilter,
  ): Promise<Station[]>;
}

/** Local, deterministic repository backed by the bundled station sample. */
export class StaticStationRepository implements IStationRepository {
  private readonly stations = stationData.map(
    (station) =>
      new Station(
        station.id,
        station.name,
        station.lat,
        station.lng,
        station.rackTotal,
        station.availableBikes,
      ),
  );

  async findNearby(
    center: Coordinates,
    radiusMeters: number,
    filter: StationFilter = {},
  ): Promise<Station[]> {
    return this.filteredStations(filter)
      .filter((station) => station.distanceTo(center) <= radiusMeters)
      .sort((a, b) => a.distanceTo(center) - b.distanceTo(center));
  }

  async findTopK(
    center: Coordinates,
    k: number,
    filter: StationFilter = {},
  ): Promise<Station[]> {
    return this.filteredStations(filter)
      .sort((a, b) => a.distanceTo(center) - b.distanceTo(center))
      .slice(0, Math.max(0, k));
  }

  private filteredStations(filter: StationFilter): Station[] {
    return this.stations.filter(
      (station) =>
        (filter.availableForRental !== true || station.isAvailableForRental()) &&
        (filter.availableForReturn !== true || station.isAvailableForReturn()),
    );
  }
}

/** Supabase-backed repository; the local repository is used when unconfigured. */
export class SupabaseStationRepository implements IStationRepository {
  private readonly client = getSupabaseClient();
  private readonly fallback = new StaticStationRepository();

  async findNearby(
    center: Coordinates,
    radiusMeters: number,
    filter: StationFilter = {},
  ): Promise<Station[]> {
    if (!this.client) {
      return this.fallback.findNearby(center, radiusMeters, filter);
    }
    return (await this.fetchStations(filter))
      .filter((station) => station.distanceTo(center) <= radiusMeters)
      .sort((a, b) => a.distanceTo(center) - b.distanceTo(center));
  }

  async findTopK(
    center: Coordinates,
    k: number,
    filter: StationFilter = {},
  ): Promise<Station[]> {
    if (!this.client) {
      return this.fallback.findTopK(center, k, filter);
    }
    return (await this.fetchStations(filter))
      .sort((a, b) => a.distanceTo(center) - b.distanceTo(center))
      .slice(0, Math.max(0, k));
  }

  private async fetchStations(filter: StationFilter): Promise<Station[]> {
    if (!this.client) {
      throw new Error("Supabase client is not configured.");
    }

    let query = this.client.schema("bike_link").from("stations").select(
      "id, name, lat, lng, rack_total, available_bikes",
    );
    if (filter.availableForRental) {
      query = query.gte("available_bikes", 1);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Supabase station lookup failed: ${error.message}`);
    }

    return (data ?? []).map(
      (record) =>
        new Station(
          record.id,
          record.name,
          record.lat,
          record.lng,
          record.rack_total,
          record.available_bikes,
        ),
    ).filter(
      (station) =>
        (filter.availableForRental !== true || station.isAvailableForRental()) &&
        (filter.availableForReturn !== true || station.isAvailableForReturn()),
    );
  }
}

/** Selects Supabase when credentials exist, otherwise the local sample. */
export function createStationRepository(): IStationRepository {
  return getSupabaseClient()
    ? new SupabaseStationRepository()
    : new StaticStationRepository();
}
