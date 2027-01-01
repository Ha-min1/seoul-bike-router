import stationData from "@/data/stations.json";
import { Station } from "@/lib/models/Station";
import type { Coordinates } from "@/lib/types/geo";
import type {
  StationDataPayload,
  StationDataSource,
  StationRecord,
} from "@/lib/types/station-data";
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
  load?(): Promise<StationDataSource>;
  getSource?(): StationDataSource | null;
}

function toStation(record: StationRecord): Station {
  return new Station(
    record.id,
    record.name,
    record.lat,
    record.lng,
    record.rackTotal,
    record.availableBikes,
  );
}

function isStationRecord(value: unknown): value is StationRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.name === "string" &&
    typeof record.lat === "number" &&
    Number.isFinite(record.lat) &&
    typeof record.lng === "number" &&
    Number.isFinite(record.lng) &&
    typeof record.rackTotal === "number" &&
    Number.isFinite(record.rackTotal) &&
    typeof record.availableBikes === "number" &&
    Number.isFinite(record.availableBikes)
  );
}

function isStationDataPayload(value: unknown): value is StationDataPayload {
  if (typeof value !== "object" || value === null) return false;
  const payload = value as Record<string, unknown>;
  return (
    (payload.source === "live" || payload.source === "static") &&
    Array.isArray(payload.stations) &&
    payload.stations.every(isStationRecord) &&
    typeof payload.count === "number" &&
    payload.count === payload.stations.length
  );
}

/** Local, deterministic repository backed by the bundled station sample. */
export class StaticStationRepository implements IStationRepository {
  private readonly stations = stationData.map(toStation);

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

/** Reads station snapshots through the server route, which handles Seoul API fallback. */
export class SeoulOpenApiStationRepository implements IStationRepository {
  private stationsPromise: Promise<Station[]> | null = null;
  private source: StationDataSource | null = null;

  getSource(): StationDataSource | null {
    return this.source;
  }

  async load(): Promise<StationDataSource> {
    await this.getStations();
    return this.source ?? "static";
  }

  async findNearby(
    center: Coordinates,
    radiusMeters: number,
    filter: StationFilter = {},
  ): Promise<Station[]> {
    return this.filteredStations(await this.getStations(), filter)
      .filter((station) => station.distanceTo(center) <= radiusMeters)
      .sort((a, b) => a.distanceTo(center) - b.distanceTo(center));
  }

  async findTopK(
    center: Coordinates,
    k: number,
    filter: StationFilter = {},
  ): Promise<Station[]> {
    return this.filteredStations(await this.getStations(), filter)
      .sort((a, b) => a.distanceTo(center) - b.distanceTo(center))
      .slice(0, Math.max(0, k));
  }

  private async getStations(): Promise<Station[]> {
    if (!this.stationsPromise) {
      this.stationsPromise = this.fetchStations().catch((error: unknown) => {
        console.error(
          "Could not load /api/stations; using bundled static station data.",
          error,
        );
        this.source = "static";
        return stationData.map(toStation);
      });
    }
    return this.stationsPromise;
  }

  private async fetchStations(): Promise<Station[]> {
    const response = await fetch("/api/stations", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Station API returned HTTP ${response.status}.`);
    }

    const payload: unknown = await response.json();
    if (!isStationDataPayload(payload)) {
      throw new Error("Station API returned an invalid response.");
    }

    this.source = payload.source;
    return payload.stations.map(toStation);
  }

  private filteredStations(
    stations: Station[],
    filter: StationFilter,
  ): Station[] {
    return stations.filter(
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

/** Selects Supabase when configured, otherwise the Seoul API route with static fallback. */
export function createStationRepository(): IStationRepository {
  return getSupabaseClient()
    ? new SupabaseStationRepository()
    : new SeoulOpenApiStationRepository();
}
