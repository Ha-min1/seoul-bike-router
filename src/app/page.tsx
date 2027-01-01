"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowRight,
  Bike,
  ChevronDown,
  Github,
  LocateFixed,
  MapPin,
  Navigation,
  Pencil,
  RotateCcw,
  X,
} from "lucide-react";
import { Drawer } from "vaul";
import { Station } from "@/lib/models/Station";
import {
  KakaoMapLinkProvider,
  NaverMapLinkProvider,
} from "@/lib/providers/MapLinkProvider";
import { createStationRepository } from "@/lib/repositories/StationRepository";
import { RouteMatcher } from "@/lib/services/RouteMatcher";
import type { Coordinates, MatchResult } from "@/lib/types/geo";
import type { StationDataSource } from "@/lib/types/station-data";
import type { UpdatesPayload, UpdateRelease } from "@/lib/types/updates";
import packageMetadata from "../../package.json";

const KakaoRouteMap = dynamic(() => import("@/components/KakaoRouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[280px] items-center justify-center rounded-2xl bg-slate-100 text-sm text-slate-500">
      지도를 불러오는 중…
    </div>
  ),
});

const PORTFOLIO_URL = "https://hamin-portfolio.vercel.app/";
const GITHUB_URL = "https://github.com/";
const APP_VERSION = `v${packageMetadata.version}`;

const presets = [
  { name: "건국대 상허기념도서관", lat: 37.5414, lng: 127.0767 },
  { name: "어린이대공원 정문", lat: 37.5506, lng: 127.078 },
  { name: "광진광장", lat: 37.5472, lng: 127.0734 },
  { name: "성수역 2번 출구", lat: 37.5446, lng: 127.0559 },
  { name: "자양사거리", lat: 37.5351, lng: 127.0826 },
];

type Endpoint = {
  label: string;
  coordinates: Coordinates;
};

function formatDistance(distanceM: number): string {
  return distanceM < 1000
    ? `${Math.round(distanceM)}m`
    : `${(distanceM / 1000).toFixed(1)}km`;
}

function isUpdatesPayload(value: unknown): value is UpdatesPayload {
  if (typeof value !== "object" || value === null) return false;
  const updates = (value as Record<string, unknown>).updates;
  if (!Array.isArray(updates)) return false;

  return updates.every((value): value is UpdateRelease => {
    if (typeof value !== "object" || value === null) return false;
    const release = value as Record<string, unknown>;
    const notes = release.notes;
    return (
      typeof release.version === "string" &&
      Array.isArray(notes) &&
      notes.every((note: unknown) => typeof note === "string")
    );
  });
}

function StationCard({
  station,
  coordinate,
  kind,
  onChange,
}: {
  station: Station;
  coordinate: Coordinates;
  kind: "start" | "end";
  onChange: () => void;
}) {
  const bikesAvailable = station.availableBikes;
  const docksAvailable = station.rackTotal - station.availableBikes;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
              kind === "start"
                ? "bg-brand-50 text-brand-700"
                : "bg-sky-50 text-sky-700"
            }`}
          >
            <Bike size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">
              {kind === "start" ? "출발 대여소" : "도착 대여소"}
            </p>
            <h3 className="mt-1 truncate font-bold text-slate-900">
              {station.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {kind === "start" ? "출발지" : "도착지"}에서 도보 직선{" "}
              {formatDistance(station.distanceTo(coordinate))}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onChange}
          aria-label={`${kind === "start" ? "출발" : "도착"} 대여소 후보 변경`}
          className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
        >
          <Pencil size={13} />
          변경
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
          자전거 {bikesAvailable}대
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          거치 여유 {docksAvailable}대
        </span>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [origin, setOrigin] = useState<Endpoint | null>(null);
  const [destination, setDestination] = useState<Endpoint | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [previewStation, setPreviewStation] = useState<Station | null>(null);
  const [previewKind, setPreviewKind] = useState<"start" | "end" | null>(null);
  const [stationSource, setStationSource] = useState<StationDataSource | null>(
    null,
  );
  const [updates, setUpdates] = useState<UpdateRelease[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const [updatesError, setUpdatesError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [manualDestination, setManualDestination] = useState(false);
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [candidateKind, setCandidateKind] = useState<"start" | "end" | null>(
    null,
  );
  const repository = useMemo(() => createStationRepository(), []);
  const matcher = useMemo(() => new RouteMatcher(repository), [repository]);

  useEffect(() => {
    let active = true;

    const loadUpdates = async () => {
      try {
        const response = await fetch("/api/updates", { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`Updates API returned HTTP ${response.status}.`);
        }
        const payload: unknown = await response.json();
        if (!isUpdatesPayload(payload)) {
          throw new Error("Updates API returned an invalid response.");
        }
        if (active) setUpdates(payload.updates);
      } catch (loadError) {
        if (!active) return;
        setUpdatesError(
          loadError instanceof Error
            ? loadError.message
            : "README 업데이트를 불러오지 못했습니다.",
        );
      } finally {
        if (active) setUpdatesLoading(false);
      }
    };

    void loadUpdates();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!repository.load) return;

    let active = true;
    void repository.load().then((source) => {
      if (active) setStationSource(source);
    });

    return () => {
      active = false;
    };
  }, [repository]);

  useEffect(() => {
    if ((origin === null) === (destination === null)) {
      return;
    }

    const endpoint = origin ?? destination;
    if (!endpoint) return;
    const kind = origin ? "start" : "end";
    const filter =
      kind === "start"
        ? { availableForRental: true }
        : { availableForReturn: true };
    let active = true;

    const loadNearestStation = async () => {
      try {
        let nearest = await repository.findTopK(
          endpoint.coordinates,
          1,
          filter,
        );
        if (nearest.length === 0) {
          nearest = await repository.findTopK(endpoint.coordinates, 1);
        }
        if (!active) return;
        setPreviewStation(nearest[0] ?? null);
        setPreviewKind(kind);
        setStationSource(repository.getSource?.() ?? null);
      } catch (matchingError) {
        if (!active) return;
        setPreviewStation(null);
        setPreviewKind(null);
        setError(
          matchingError instanceof Error
            ? matchingError.message
            : "주변 대여소를 찾는 중 문제가 발생했습니다.",
        );
      }
    };

    void loadNearestStation();
    return () => {
      active = false;
    };
  }, [origin, destination, repository]);

  const runMatch = useCallback(
    async (from: Endpoint | null, to: Endpoint | null) => {
      if (!from || !to) return;
      setBusy(true);
      setResult(null);
      setPreviewStation(null);
      setPreviewKind(null);
      setError("");
      setStatus("");
      try {
        const match = await matcher.match(from.coordinates, to.coordinates);
        setResult(match);
        setStationSource(repository.getSource?.() ?? null);
      } catch (matchingError) {
        setResult(null);
        setStationSource(repository.getSource?.() ?? null);
        setError(
          matchingError instanceof Error
            ? matchingError.message
            : "대여소를 찾는 중 문제가 발생했습니다.",
        );
      } finally {
        setBusy(false);
      }
    },
    [matcher, repository],
  );

  const getCurrentLocation = () => {
    setError("");
    setStatus("");
    if (!navigator.geolocation) {
      setError("이 브라우저에서는 위치 기능을 사용할 수 없습니다.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const current = {
          label: "내 현재 위치",
          coordinates: { lat: coords.latitude, lng: coords.longitude },
        };
        setOrigin(current);
        setStatus("현재 위치를 출발지로 설정했습니다.");
        if (destination) {
          void runMatch(current, destination);
        } else {
          setResult(null);
        }
      },
      (positionError) => {
        setError(
          positionError.code === positionError.PERMISSION_DENIED
            ? "위치 권한을 허용해야 현재 위치를 사용할 수 있습니다."
            : "현재 위치를 가져오지 못했습니다. 권한과 위치 서비스를 확인해 주세요.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const selectOriginPreset = (preset: (typeof presets)[number]) => {
    const selected = { label: preset.name, coordinates: preset };
    setOrigin(selected);
    setError("");
    setStatus("");
    if (destination) {
      void runMatch(selected, destination);
    } else {
      setResult(null);
    }
  };

  const selectMapLocation = useCallback(
    (kind: "origin" | "destination", coordinates: Coordinates) => {
      const selected: Endpoint = {
        label: kind === "origin" ? "지도에서 선택한 출발지" : "지도에서 선택한 도착지",
        coordinates,
      };
      setError("");
      setStatus("");
      if (kind === "origin") {
        setOrigin(selected);
        if (destination) {
          void runMatch(selected, destination);
        } else {
          setResult(null);
        }
      } else {
        setDestination(selected);
        if (origin) {
          void runMatch(origin, selected);
        } else {
          setResult(null);
        }
      }
    },
    [destination, origin, runMatch],
  );

  const updateMapLocationLabel = useCallback(
    (kind: "origin" | "destination", coordinates: Coordinates, label: string) => {
      if (kind === "origin") {
        setOrigin((current) =>
          current &&
          current.coordinates.lat === coordinates.lat &&
          current.coordinates.lng === coordinates.lng
            ? { ...current, label }
            : current,
        );
      } else {
        setDestination((current) =>
          current &&
          current.coordinates.lat === coordinates.lat &&
          current.coordinates.lng === coordinates.lng
            ? { ...current, label }
            : current,
        );
      }
    },
    [],
  );

  const selectDestinationPreset = (preset: (typeof presets)[number]) => {
    const selected = { label: preset.name, coordinates: preset };
    setDestination(selected);
    setManualLat(String(preset.lat));
    setManualLng(String(preset.lng));
    setError("");
    setStatus("");
    if (origin) {
      void runMatch(origin, selected);
    } else {
      setResult(null);
    }
  };

  const applyManualDestination = () => {
    if (!manualLat.trim() || !manualLng.trim()) {
      setError("위도와 경도를 모두 입력해 주세요.");
      return;
    }
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setError("위도는 -90~90, 경도는 -180~180 사이의 숫자로 입력해 주세요.");
      return;
    }
    const custom = {
      label: "직접 입력한 위치",
      coordinates: { lat, lng },
    };
    setDestination(custom);
    setError("");
    setStatus("");
    if (origin) {
      void runMatch(origin, custom);
    } else {
      setResult(null);
    }
  };

  const openCandidatePicker = (kind: "start" | "end") => {
    setCandidateKind(kind);
  };

  const resetRoute = () => {
    setOrigin(null);
    setDestination(null);
    setResult(null);
    setPreviewStation(null);
    setPreviewKind(null);
    setManualDestination(false);
    setManualLat("");
    setManualLng("");
    setCandidateKind(null);
    setBusy(false);
    setError("");
    setStatus("경로가 초기화되었습니다.");
  };

  const chooseCandidate = (station: Station) => {
    if (!result || !candidateKind || !origin || !destination) return;
    setResult({
      ...result,
      ...(candidateKind === "start"
        ? { startStation: station }
        : { endStation: station }),
      totalWalkDistanceM:
        (candidateKind === "start"
          ? station.distanceTo(origin.coordinates)
          : result.startStation.distanceTo(origin.coordinates)) +
        (candidateKind === "end"
          ? station.distanceTo(destination.coordinates)
          : result.endStation.distanceTo(destination.coordinates)),
    });
    setCandidateKind(null);
  };

  const openMap = (provider: "kakao" | "naver") => {
    if (!result) return;
    const linkProvider =
      provider === "kakao"
        ? new KakaoMapLinkProvider()
        : new NaverMapLinkProvider();
    window.location.href = linkProvider.buildBicycleRouteUrl(
      result.startStation,
      result.endStation,
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent),
    );
  };

  const candidates =
    candidateKind === "start"
      ? result?.startCandidates
      : result?.endCandidates;
  const candidateCoordinate =
    candidateKind === "start" ? origin?.coordinates : destination?.coordinates;
  const hasMapAction = Boolean(result);

  return (
    <main className="mx-auto min-h-screen max-w-md bg-[#f5f7f6] pb-32">
      <header className="px-5 pb-5 pt-9">
        <div className="flex items-center gap-2 text-brand-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100">
            <Bike size={21} />
          </span>
          <span className="text-xs font-extrabold tracking-tight sm:text-sm">
            seoul-bike-router
          </span>
          <span className="rounded-full bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-700">
            {APP_VERSION}
          </span>
        </div>
        <h1 className="mt-5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">
          가까운 따릉이로
          <br />
          자전거 길찾기
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          대여소를 자동으로 매칭하고 지도 앱으로 연결해요.
        </p>
      </header>

      <section className="space-y-4 px-4" aria-label="길찾기 설정">
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <LocateFixed size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold text-slate-900">출발지</h2>
              <p className="mt-1 text-sm text-slate-600">
                {origin?.label ?? "현재 위치를 가져오거나 장소를 선택하세요"}
              </p>
              <button
                type="button"
                onClick={getCurrentLocation}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-700"
              >
                <LocateFixed size={16} />
                내 위치 가져오기
              </button>
            </div>
          </div>
          <div className="ml-11 mt-3 flex flex-wrap gap-2">
            {presets.slice(0, 3).map((preset) => (
              <button
                key={`origin-${preset.name}`}
                type="button"
                onClick={() => selectOriginPreset(preset)}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-brand-500 hover:text-brand-700"
              >
                {preset.name}
              </button>
              ))}
          </div>

          <div className="my-4 ml-[15px] h-6 border-l border-dashed border-slate-300" />

          <div className="flex items-start gap-3">
            <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-700">
              <MapPin size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-slate-900">도착지</h2>
                <button
                  type="button"
                  onClick={() => setManualDestination((open) => !open)}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                >
                  {manualDestination ? <X size={13} /> : <Pencil size={13} />}
                  {manualDestination ? "장소 선택" : "좌표 직접 입력"}
                </button>
              </div>
              {!manualDestination ? (
                <>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {destination?.label ?? "장소를 선택하거나 지도에서 찍어주세요"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {presets.map((preset) => (
                      <button
                        key={`destination-${preset.name}`}
                        type="button"
                        onClick={() => selectDestinationPreset(preset)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                          destination?.label === preset.name
                            ? "border-brand-500 bg-brand-50 text-brand-700"
                            : "border-slate-200 text-slate-600 hover:border-brand-500"
                        }`}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-slate-500">위도와 경도를 입력하세요.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs font-semibold text-slate-500">
                      위도
                      <input
                        inputMode="decimal"
                        value={manualLat}
                        onChange={(event) => setManualLat(event.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-brand-500"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-500">
                      경도
                      <input
                        inputMode="decimal"
                        value={manualLng}
                        onChange={(event) => setManualLng(event.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-brand-500"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={applyManualDestination}
                    className="w-full rounded-xl border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm font-bold text-brand-700"
                  >
                    좌표 적용
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <section
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-2 shadow-sm"
          aria-label="경로 지도"
        >
          <KakaoRouteMap
            origin={origin?.coordinates ?? null}
            destination={destination?.coordinates ?? null}
            originLabel={origin?.label ?? null}
            destinationLabel={destination?.label ?? null}
            startStation={
              result?.startStation ??
              (previewKind === "start" ? previewStation : null)
            }
            endStation={
              result?.endStation ??
              (previewKind === "end" ? previewStation : null)
            }
            onLocationSelect={selectMapLocation}
            onLocationLabel={updateMapLocationLabel}
            onReset={resetRoute}
          />
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-2 py-2 text-[11px] font-medium text-slate-500">
            <span className="flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-brand-600" />
              출발
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-sky-600" />
              도착
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-0.5 w-5 border-t-2 border-dashed border-brand-600" />
              도보
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-0.5 w-5 bg-brand-600" />
              자전거
            </span>
          </div>
        </section>

        {status && (
          <p role="status" className="px-1 text-sm font-medium text-brand-700">
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-slate-900">추천 대여소</h2>
            {stationSource && (
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">
                {stationSource === "live" ? "실시간" : "샘플 데이터"}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              origin && destination && void runMatch(origin, destination)
            }
            disabled={!origin || !destination || busy}
            className="flex items-center gap-1 text-xs font-semibold text-slate-500 disabled:opacity-40"
          >
            <RotateCcw size={13} />
            다시 찾기
          </button>
        </div>

        {!origin && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-6 text-center">
            <Navigation className="mx-auto text-slate-400" size={22} />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              출발지를 설정하면 가까운 대여소를 찾아드려요.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              위치를 허용하거나 위의 장소를 선택하세요.
            </p>
          </div>
        )}

        {busy && (
          <div className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-slate-500">
            이용 가능한 대여소를 찾고 있어요…
          </div>
        )}

        {result && origin && destination && (
          <>
            <StationCard
              station={result.startStation}
              coordinate={origin.coordinates}
              kind="start"
              onChange={() => openCandidatePicker("start")}
            />
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
              <span className="h-px flex-1 bg-slate-200" />
              <ArrowDown size={14} />
              총 도보 직선 {formatDistance(result.totalWalkDistanceM)}
              <span className="h-px flex-1 bg-slate-200" />
            </div>
            <StationCard
              station={result.endStation}
              coordinate={destination.coordinates}
              kind="end"
              onChange={() => openCandidatePicker("end")}
            />
          </>
        )}
      </section>

      <footer className="space-y-2 px-5 pb-5 pt-7 text-center">
        <div className="flex items-center justify-center gap-4 text-xs font-semibold text-slate-500">
          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-brand-700"
          >
            Developed by 조하민
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="inline-flex items-center gap-1 hover:text-brand-700"
          >
            <Github size={14} />
            GitHub
          </a>
        </div>
        <p className="text-[11px] text-slate-400">
          서울 열린데이터광장 공공데이터 기반 토이 프로젝트
        </p>
      </footer>

      <details className="group mx-4 mb-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
          <span className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900">업데이트</span>
            <span className="text-[11px] font-semibold text-slate-400">
              {APP_VERSION}
            </span>
          </span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="space-y-3 border-t border-slate-100 px-4 py-3">
          {updatesLoading ? (
            <p role="status" className="text-xs text-slate-500">
              업데이트를 불러오는 중…
            </p>
          ) : updatesError ? (
            <p role="alert" className="text-xs text-red-600">
              {updatesError}
            </p>
          ) : (
            updates.map((release) => (
              <article key={release.version}>
                <h2 className="text-xs font-semibold text-brand-700">
                  {release.version}
                </h2>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                  {release.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </article>
            ))
          )}
        </div>
      </details>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-slate-200 bg-white/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 min-[400px]:gap-3">
          <button
            type="button"
            onClick={() => openMap("kakao")}
            disabled={!hasMapAction}
            className="flex min-h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#fee500] px-2 text-sm font-bold text-[#191919] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowRight size={15} />
            카카오맵 길찾기
          </button>
          <button
            type="button"
            onClick={() => openMap("naver")}
            disabled={!hasMapAction}
            className="flex min-h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#03c75a] px-2 text-sm font-bold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowRight size={15} />
            네이버 지도 길찾기
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          대여소 간 자전거 길은 선택한 지도 앱에서 확인할 수 있어요.
        </p>
      </div>

      <Drawer.Root
        open={candidateKind !== null}
        onOpenChange={(open) => !open && setCandidateKind(null)}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-30 bg-black/40" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200" />
            <div className="flex items-start justify-between">
              <div>
                <Drawer.Title className="text-lg font-extrabold text-slate-900">
                  {candidateKind === "start" ? "출발 대여소 후보" : "도착 대여소 후보"}
                </Drawer.Title>
                <Drawer.Description className="mt-1 text-sm text-slate-500">
                  이용 조건과 거리를 확인하고 선택하세요.
                </Drawer.Description>
              </div>
              <button
                type="button"
                onClick={() => setCandidateKind(null)}
                aria-label="후보 창 닫기"
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {candidateCoordinate &&
                candidates?.map((station) => (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => chooseCandidate(station)}
                  className="flex w-full items-center justify-between rounded-2xl border border-slate-200 p-4 text-left hover:border-brand-500 hover:bg-brand-50/50"
                >
                  <span>
                    <span className="block font-bold text-slate-900">{station.name}</span>
                    <span className="mt-1 block text-xs text-slate-500">
                      자전거 {station.availableBikes}대 · 거치 여유{" "}
                      {station.rackTotal - station.availableBikes}대
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs font-semibold text-brand-700">
                    {formatDistance(
                      station.distanceTo(candidateCoordinate),
                    )}
                    <ArrowRight size={14} />
                  </span>
                </button>
              ))}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </main>
  );
}
