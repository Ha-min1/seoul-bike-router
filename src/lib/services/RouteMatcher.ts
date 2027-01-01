import type { IStationRepository } from "@/lib/repositories/StationRepository";
import type { Station } from "@/lib/models/Station";
import type { Coordinates, MatchResult } from "@/lib/types/geo";

/** Matches endpoints to the nearest stations with usable inventory. */
export class RouteMatcher {
  private static readonly INITIAL_RADIUS_M = 500;
  private static readonly MAX_RADIUS_M = 50_000;
  private static readonly CANDIDATE_COUNT = 3;

  constructor(private readonly stationRepository: IStationRepository) {}

  /** Find the nearest rentable start and preferred return-capable destination. */
  async match(
    origin: Coordinates,
    destination: Coordinates,
  ): Promise<MatchResult> {
    const startCandidates = await this.findRentableStations(origin);
    const allEndCandidates = await this.stationRepository.findNearby(
      destination,
      RouteMatcher.MAX_RADIUS_M,
    );
    const returnableCandidates = allEndCandidates.filter((station) =>
      station.isAvailableForReturn(),
    );
    const endCandidates = (returnableCandidates.length > 0
      ? returnableCandidates
      : allEndCandidates
    ).slice(0, RouteMatcher.CANDIDATE_COUNT);

    if (endCandidates.length === 0) {
      throw new Error("도착지 주변에서 이용 가능한 따릉이 대여소를 찾지 못했습니다.");
    }

    const startStation = startCandidates[0];
    const endStation = endCandidates[0];
    return {
      startStation,
      endStation,
      startCandidates: startCandidates.slice(0, RouteMatcher.CANDIDATE_COUNT),
      endCandidates,
      totalWalkDistanceM:
        startStation.distanceTo(origin) + endStation.distanceTo(destination),
    };
  }

  private async findRentableStations(origin: Coordinates) {
    let radiusMeters = RouteMatcher.INITIAL_RADIUS_M;
    let candidates: Station[] = [];
    while (true) {
      candidates = await this.stationRepository.findNearby(
        origin,
        radiusMeters,
        { availableForRental: true },
      );
      if (
        candidates.length >= RouteMatcher.CANDIDATE_COUNT ||
        radiusMeters === RouteMatcher.MAX_RADIUS_M
      ) {
        break;
      }
      radiusMeters = Math.min(
        radiusMeters * 2,
        RouteMatcher.MAX_RADIUS_M,
      );
    }
    if (candidates.length === 0) {
      throw new Error("출발지 주변에 대여 가능한 따릉이가 없습니다.");
    }
    return candidates.slice(0, RouteMatcher.CANDIDATE_COUNT);
  }
}
