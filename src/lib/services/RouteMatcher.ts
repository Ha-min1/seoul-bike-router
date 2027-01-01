import type { IStationRepository } from "@/lib/repositories/StationRepository";
import type { Coordinates, MatchResult } from "@/lib/types/geo";

/** Matches endpoints to the nearest stations with usable inventory. */
export class RouteMatcher {
  private static readonly CANDIDATE_COUNT = 3;

  constructor(private readonly stationRepository: IStationRepository) {}

  /** Find the nearest rentable start and preferred return-capable destination. */
  async match(
    origin: Coordinates,
    destination: Coordinates,
  ): Promise<MatchResult> {
    const [startCandidates, endCandidates] = await Promise.all([
      this.stationRepository.findTopK(
        origin,
        RouteMatcher.CANDIDATE_COUNT,
        { availableForRental: true },
      ),
      this.stationRepository.findTopK(
        destination,
        RouteMatcher.CANDIDATE_COUNT,
      ),
    ]);

    if (startCandidates.length === 0) {
      throw new Error("대여 가능한 따릉이 대여소를 찾지 못했습니다.");
    }
    if (endCandidates.length === 0) {
      throw new Error("도착지에서 가장 가까운 따릉이 대여소를 찾지 못했습니다.");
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
}
