import stationData from "@/data/stations.json";
import type {
  StationDataPayload,
  StationRecord,
} from "@/lib/types/station-data";

interface SeoulBikeRow {
  stationId?: unknown;
  stationName?: unknown;
  stationLatitude?: unknown;
  stationLongitude?: unknown;
  rackTotCnt?: unknown;
  parkingBikeTotCnt?: unknown;
}

interface SeoulBikeList {
  list_total_count?: unknown;
  RESULT?: {
    CODE?: unknown;
    MESSAGE?: unknown;
  };
  row?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toNumber(value: unknown): number | null {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return null;
  }
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseStation(value: unknown): StationRecord | null {
  if (!isRecord(value)) return null;
  const row = value as SeoulBikeRow;
  const lat = toNumber(row.stationLatitude);
  const lng = toNumber(row.stationLongitude);
  const rackTotal = toNumber(row.rackTotCnt);
  const availableBikes = toNumber(row.parkingBikeTotCnt);

  if (
    typeof row.stationId !== "string" ||
    typeof row.stationName !== "string" ||
    lat === null ||
    lng === null ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    rackTotal === null ||
    availableBikes === null
  ) {
    return null;
  }

  return {
    id: row.stationId,
    name: row.stationName,
    lat,
    lng,
    rackTotal,
    availableBikes,
  };
}

async function fetchBikeList(
  apiKey: string,
  start: number,
  end: number,
): Promise<{ totalCount: number; stations: StationRecord[] }> {
  const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/json/bikeList/${start}/${end}/`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Seoul Open API returned HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !isRecord(payload.rentBikeStatus)) {
    throw new Error("Seoul Open API returned an invalid bikeList response.");
  }

  const bikeList = payload.rentBikeStatus as SeoulBikeList;
  if (
    !isRecord(bikeList.RESULT) ||
    bikeList.RESULT.CODE !== "INFO-000" ||
    !Array.isArray(bikeList.row)
  ) {
    const message =
      typeof bikeList.RESULT?.MESSAGE === "string"
        ? bikeList.RESULT.MESSAGE
        : "Unexpected bikeList response.";
    throw new Error(`Seoul Open API error: ${message}`);
  }

  const totalCount = toNumber(bikeList.list_total_count);
  if (totalCount === null) {
    throw new Error("Seoul Open API did not return a valid station count.");
  }

  const stations = bikeList.row
    .map(parseStation)
    .filter((station): station is StationRecord => station !== null);
  if (stations.length !== bikeList.row.length) {
    throw new Error("Seoul Open API returned invalid station records.");
  }

  return { totalCount, stations };
}

function getStaticPayload(): StationDataPayload {
  return { stations: stationData, source: "static" };
}

async function getLivePayload(apiKey: string): Promise<StationDataPayload> {
  const firstPage = await fetchBikeList(apiKey, 1, 1000);
  const ranges: Array<{ start: number; end: number }> = [];
  for (let start = 1001; start <= firstPage.totalCount; start += 1000) {
    ranges.push({
      start,
      end: Math.min(start + 999, firstPage.totalCount),
    });
  }

  const remainingPages = await Promise.all(
    ranges.map(({ start, end }) => fetchBikeList(apiKey, start, end)),
  );
  const stations = [
    ...firstPage.stations,
    ...remainingPages.flatMap((page) => page.stations),
  ];
  if (stations.length === 0) {
    throw new Error("Seoul Open API returned no station records.");
  }

  return { stations, source: "live" };
}

export async function GET(): Promise<Response> {
  const apiKey = process.env.SEOUL_OPEN_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(getStaticPayload());
  }

  try {
    return Response.json(await getLivePayload(apiKey));
  } catch (error) {
    console.error(
      "Seoul Open API request failed; returning bundled static station data.",
      error,
    );
    return Response.json(getStaticPayload());
  }
}
