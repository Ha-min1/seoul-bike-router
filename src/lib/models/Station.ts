import type { Coordinates } from "@/lib/types/geo";

/** A bike-share station and its current capacity snapshot. */
export class Station {
  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly lat: number,
    public readonly lng: number,
    public readonly rackTotal: number,
    public readonly availableBikes: number,
  ) {}

  /** Whether at least one bike can be rented. */
  isAvailableForRental(): boolean {
    return this.availableBikes >= 1;
  }

  /** Whether at least one empty rack is available for a return. */
  isAvailableForReturn(): boolean {
    return this.rackTotal - this.availableBikes >= 1;
  }

  /** Return the great-circle distance to a coordinate in meters. */
  distanceTo(coord: Coordinates): number {
    const earthRadiusM = 6_371_000;
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
    const lat1 = toRadians(this.lat);
    const lat2 = toRadians(coord.lat);
    const deltaLat = toRadians(coord.lat - this.lat);
    const deltaLng = toRadians(coord.lng - this.lng);
    const haversine =
      Math.sin(deltaLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;

    return 2 * earthRadiusM * Math.asin(Math.sqrt(Math.min(1, haversine)));
  }
}
