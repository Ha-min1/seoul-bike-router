export type StationDataSource = "live" | "static";

export interface StationRecord {
  id: string;
  name: string;
  lat: number;
  lng: number;
  rackTotal: number;
  availableBikes: number;
}

export interface StationDataPayload {
  stations: StationRecord[];
  source: StationDataSource;
  count: number;
}
