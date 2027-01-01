"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

interface StationRow {
  id: string;
  name: string;
  lat: number;
  lng: number;
  rack_total: number;
  available_bikes: number;
  updated_at: string;
}

interface SavedRouteRow {
  id: number;
  name: string;
  origin_lat: number;
  origin_lng: number;
  destination_lat: number;
  destination_lng: number;
  created_at: string;
}

interface BikeLinkDatabase {
  bike_link: {
    Tables: {
      stations: {
        Row: StationRow;
        Insert: Omit<StationRow, "updated_at"> & { updated_at?: string };
        Update: Partial<StationRow>;
        Relationships: [];
      };
      saved_routes: {
        Row: SavedRouteRow;
        Insert: Omit<SavedRouteRow, "id" | "created_at"> & {
          id?: number;
          created_at?: string;
        };
        Update: Partial<SavedRouteRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

type BikeLinkClient = SupabaseClient<BikeLinkDatabase, "bike_link">;

let supabaseClient: BikeLinkClient | null | undefined;

/** Return the configured bike_link Supabase client, or null when unset. */
export function getSupabaseClient(): BikeLinkClient | null {
  if (supabaseClient !== undefined) {
    return supabaseClient;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  supabaseClient =
    url && anonKey
      ? createClient<BikeLinkDatabase, "bike_link">(url, anonKey, {
          db: { schema: "bike_link" },
        })
      : null;
  return supabaseClient;
}
