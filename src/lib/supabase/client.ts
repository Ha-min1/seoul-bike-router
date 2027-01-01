"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

interface StationRow extends Record<string, unknown> {
  id: string;
  name: string;
  lat: number;
  lng: number;
  rack_total: number;
  available_bikes: number;
  updated_at: string;
}

interface SavedRouteRow extends Record<string, unknown> {
  id: number;
  name: string;
  origin_lat: number;
  origin_lng: number;
  destination_lat: number;
  destination_lng: number;
  created_at: string;
}

interface SupabaseDatabase {
  public: {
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

type SupabaseDatabaseClient = SupabaseClient<SupabaseDatabase, "public">;

let supabaseClient: SupabaseDatabaseClient | null | undefined;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function createSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  ) as SupabaseClient;
}

/** Return the configured public-schema Supabase client, or null when unset. */
export function getSupabaseClient(): SupabaseDatabaseClient | null {
  if (supabaseClient !== undefined) {
    return supabaseClient;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  supabaseClient =
    url && publishableKey
      ? (createBrowserClient(url, publishableKey) as SupabaseDatabaseClient)
      : null;
  return supabaseClient;
}
