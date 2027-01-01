import type { Station } from "@/lib/models/Station";

/** Latitude and longitude in decimal degrees. */
export interface Coordinates {
  lat: number;
  lng: number;
}

/** A route match with nearby alternatives for both endpoints. */
export interface MatchResult {
  startStation: Station;
  endStation: Station;
  startCandidates: Station[];
  endCandidates: Station[];
  totalWalkDistanceM: number;
}
