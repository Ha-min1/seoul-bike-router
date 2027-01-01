"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Station } from "@/lib/models/Station";
import type { Coordinates } from "@/lib/types/geo";

type EndpointKind = "origin" | "destination";
type SdkState = "loading" | "ready" | "missing" | "error";

interface KakaoRouteMapProps {
  origin: Coordinates | null;
  destination: Coordinates | null;
  originLabel: string | null;
  destinationLabel: string | null;
  startStation: Station | null;
  endStation: Station | null;
  onLocationSelect: (kind: EndpointKind, coordinates: Coordinates) => void;
  onLocationLabel: (
    kind: EndpointKind,
    coordinates: Coordinates,
    label: string,
  ) => void;
  onReset: () => void;
}

const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY;

function createOverlay(
  sdk: KakaoMapSdk,
  map: KakaoMapInstance,
  kind: "origin" | "destination" | "start-station" | "end-station",
  coordinates: Coordinates,
  label: string,
  availableBikes?: number,
): KakaoMapOverlay {
  const content = document.createElement("div");
  content.className = `kakao-map-marker kakao-map-marker-${kind}`;

  const pin = document.createElement("span");
  pin.className = "kakao-map-marker-pin";
  pin.setAttribute("aria-hidden", "true");
  content.append(pin);

  const text = document.createElement("span");
  text.className = "kakao-map-marker-label";
  text.textContent =
    availableBikes === undefined
      ? label
      : `${label} · 자전거 ${availableBikes}대`;
  content.append(text);

  return new sdk.maps.CustomOverlay({
    map,
    position: new sdk.maps.LatLng(coordinates.lat, coordinates.lng),
    content,
    yAnchor: 1.15,
    clickable: true,
  });
}

/** Kakao Maps JavaScript SDK map with map-click endpoint selection. */
export default function KakaoRouteMap({
  origin,
  destination,
  originLabel,
  destinationLabel,
  startStation,
  endStation,
  onLocationSelect,
  onLocationLabel,
  onReset,
}: KakaoRouteMapProps) {
  const [sdkState, setSdkState] = useState<SdkState>(
    appKey ? "loading" : "missing",
  );
  const [selectionMode, setSelectionMode] = useState<EndpointKind>("origin");
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeError, setPlaceError] = useState("");
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const pickModeRef = useRef<EndpointKind>("origin");
  const initialCenterRef = useRef(
    origin ?? destination ?? { lat: 37.5665, lng: 126.978 },
  );
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KakaoMapInstance | null>(null);
  const geocoderRef = useRef<KakaoGeocoder | null>(null);
  const placesRef = useRef<KakaoPlaces | null>(null);
  const overlaysRef = useRef<KakaoMapOverlay[]>([]);
  const selectCallbackRef = useRef(onLocationSelect);
  const labelCallbackRef = useRef(onLocationLabel);

  useEffect(() => {
    selectCallbackRef.current = onLocationSelect;
    labelCallbackRef.current = onLocationLabel;
  }, [onLocationSelect, onLocationLabel]);

  useEffect(() => {
    if (!appKey) return;

    let cancelled = false;
    const scriptId = "kakao-maps-sdk";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    let loadTimeout: number | undefined;

    const initializeSdk = () => {
      const kakao = window.kakao;
      if (!kakao) {
        if (!cancelled) setSdkState("error");
        return;
      }

      loadTimeout = window.setTimeout(() => {
        if (!cancelled) setSdkState("error");
      }, 12_000);

      try {
        kakao.maps.load(() => {
          if (loadTimeout !== undefined) window.clearTimeout(loadTimeout);
          if (!cancelled) setSdkState("ready");
        });
      } catch {
        if (loadTimeout !== undefined) window.clearTimeout(loadTimeout);
        if (!cancelled) setSdkState("error");
      }
    };

    const handleLoad = () => initializeSdk();
    const handleError = () => {
      if (!cancelled) setSdkState("error");
    };

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.async = true;
      script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&libraries=services&autoload=false`;
    }

    if (window.kakao) {
      initializeSdk();
    } else {
      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);
      if (!script.isConnected) document.head.append(script);
    }

    return () => {
      cancelled = true;
      if (loadTimeout !== undefined) window.clearTimeout(loadTimeout);
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
    };
  }, []);

  const reverseGeocode = useCallback(
    (kind: EndpointKind, coordinates: Coordinates) => {
      const geocoder = geocoderRef.current;
      const kakao = window.kakao;
      if (!geocoder || !kakao) return;

      geocoder.coord2Address(
        coordinates.lng,
        coordinates.lat,
        (results, status) => {
          if (status !== kakao.maps.services.Status.OK || !results[0]) return;

          const address =
            results[0].road_address?.address_name ??
            results[0].address?.address_name ??
            results[0].address?.region_3depth_name;
          if (!address) return;

          const shortAddress = address.split(" ").slice(-2).join(" ");
          labelCallbackRef.current(kind, coordinates, shortAddress);
        },
      );
    },
    [],
  );

  useEffect(() => {
    const kakao = window.kakao;
    const element = mapElementRef.current;
    if (sdkState !== "ready" || !kakao || !element) return;

    const map = new kakao.maps.Map(element, {
      center: new kakao.maps.LatLng(
        initialCenterRef.current.lat,
        initialCenterRef.current.lng,
      ),
      level: 5,
    });
    const geocoder = new kakao.maps.services.Geocoder();
    const places = new kakao.maps.services.Places();
    mapRef.current = map;
    geocoderRef.current = geocoder;
    placesRef.current = places;

    const handleMapClick = (event: KakaoMapClickEvent) => {
      const coordinates = {
        lat: event.latLng.getLat(),
        lng: event.latLng.getLng(),
      };
      const currentMode = pickModeRef.current;
      if (currentMode === "origin") {
        pickModeRef.current = "destination";
        setSelectionMode("destination");
      }
      selectCallbackRef.current(currentMode, coordinates);
      reverseGeocode(currentMode, coordinates);
    };

    kakao.maps.event.addListener(map, "click", handleMapClick);
    return () => {
      kakao.maps.event.removeListener(map, "click", handleMapClick);
      overlaysRef.current.forEach((overlay) => overlay.setMap(null));
      overlaysRef.current = [];
      mapRef.current = null;
      geocoderRef.current = null;
      placesRef.current = null;
    };
  }, [sdkState, reverseGeocode]);

  useEffect(() => {
    const kakao = window.kakao;
    const map = mapRef.current;
    if (sdkState !== "ready" || !kakao || !map) return;

    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    const overlays: KakaoMapOverlay[] = [];
    const paths: KakaoLatLng[][] = [];
    const toLatLng = (point: Coordinates) =>
      new kakao.maps.LatLng(point.lat, point.lng);

    if (origin) {
      overlays.push(
        createOverlay(
          kakao,
          map,
          "origin",
          origin,
          originLabel ?? "출발지",
        ),
      );
    }
    if (destination) {
      overlays.push(
        createOverlay(
          kakao,
          map,
          "destination",
          destination,
          destinationLabel ?? "도착지",
        ),
      );
    }

    if (startStation) {
      const point = {
        lat: startStation.lat,
        lng: startStation.lng,
      };
      overlays.push(
        createOverlay(
          kakao,
          map,
          "start-station",
          point,
          startStation.name,
          startStation.availableBikes,
        ),
      );
    }

    if (endStation) {
      const point = {
        lat: endStation.lat,
        lng: endStation.lng,
      };
      overlays.push(
        createOverlay(
          kakao,
          map,
          "end-station",
          point,
          endStation.name,
          endStation.availableBikes,
        ),
      );
      if (startStation) {
        paths.push([
          toLatLng({ lat: startStation.lat, lng: startStation.lng }),
          toLatLng(point),
        ]);
      }
      if (destination) {
        paths.push([toLatLng(point), toLatLng(destination)]);
      }
    }

    if (origin && startStation) {
      paths.unshift([
        toLatLng(origin),
        toLatLng({ lat: startStation.lat, lng: startStation.lng }),
      ]);
    }

    paths.forEach((path, index) => {
      overlays.push(
        new kakao.maps.Polyline({
          map,
          path,
          strokeWeight: index === 1 ? 5 : 3,
          strokeColor: index === 1 ? "#16804f" : "#64748b",
          strokeOpacity: 0.9,
          strokeStyle: index === 1 ? "solid" : "dash",
        }),
      );
    });

    overlaysRef.current = overlays;

    const boundsPoints: Coordinates[] = [];
    if (origin) boundsPoints.push(origin);
    if (destination) boundsPoints.push(destination);
    if (startStation) {
      boundsPoints.push({ lat: startStation.lat, lng: startStation.lng });
    }
    if (endStation) {
      boundsPoints.push({ lat: endStation.lat, lng: endStation.lng });
    }

    if (boundsPoints.length > 1) {
      const bounds = new kakao.maps.LatLngBounds();
      boundsPoints.forEach((point) => bounds.extend(toLatLng(point)));
      map.setBounds(bounds);
    } else if (boundsPoints.length === 1) {
      const center = boundsPoints[0];
      map.setCenter(toLatLng(center));
    }
  }, [
    sdkState,
    origin,
    destination,
    originLabel,
    destinationLabel,
    startStation,
    endStation,
  ]);

  const loadMessage =
    sdkState === "missing"
      ? "카카오 지도 API 키가 설정되지 않았습니다. NEXT_PUBLIC_KAKAO_MAP_APP_KEY를 설정하고 개발 서버를 다시 시작해 주세요."
      : sdkState === "error"
        ? "카카오 지도를 불러오지 못했습니다. JavaScript 키와 카카오 개발자 콘솔의 웹 도메인 설정을 확인해 주세요."
        : "카카오 지도를 불러오는 중입니다…";

  const changeSelectionMode = (kind: EndpointKind) => {
    pickModeRef.current = kind;
    setSelectionMode(kind);
  };

  const searchPlaces = () => {
    const query = placeQuery.trim();
    const places = placesRef.current;
    const kakao = window.kakao;
    if (!query) {
      setPlaceError("검색할 장소를 입력해 주세요.");
      return;
    }
    if (!places || !kakao) {
      setPlaceError("장소 검색을 사용할 수 없습니다.");
      return;
    }

    setPlaceError("");
    setSearchingPlaces(true);
    places.keywordSearch(query, (results, status) => {
      setSearchingPlaces(false);
      if (status !== kakao.maps.services.Status.OK || !results[0]) {
        setPlaceError("검색 결과가 없습니다.");
        return;
      }

      const place = results[0];
      const coordinates = {
        lat: Number(place.y),
        lng: Number(place.x),
      };
      const kind = pickModeRef.current;
      selectCallbackRef.current(kind, coordinates);
      labelCallbackRef.current(kind, coordinates, place.place_name);
      mapRef.current?.setCenter(
        new kakao.maps.LatLng(coordinates.lat, coordinates.lng),
      );

      if (kind === "origin") {
        pickModeRef.current = "destination";
        setSelectionMode("destination");
      }
    });
  };

  const resetRoute = () => {
    setPlaceQuery("");
    setPlaceError("");
    pickModeRef.current = "origin";
    setSelectionMode("origin");
    onReset();
  };

  return (
    <div className="space-y-3">
      {sdkState === "ready" && (
        <div className="space-y-2 px-1 pt-1">
          <div className="flex items-center gap-2">
            <form
              className="flex min-w-0 flex-1 items-center gap-1"
              onSubmit={(event) => {
                event.preventDefault();
                searchPlaces();
              }}
            >
              <label className="sr-only" htmlFor="kakao-place-search">
                Places 장소 검색
              </label>
              <input
                id="kakao-place-search"
                value={placeQuery}
                onChange={(event) => setPlaceQuery(event.target.value)}
                placeholder="Places 검색"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={searchingPlaces}
                className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {searchingPlaces ? "검색 중" : "검색"}
              </button>
            </form>
            <button
              type="button"
              onClick={resetRoute}
              className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              초기화
            </button>
          </div>
          {placeError && (
            <p role="alert" className="text-xs text-red-600">
              {placeError}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              지도를 눌러 위치를 설정하세요
            </p>
            <div
              className="grid shrink-0 grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              role="group"
              aria-label="지도 클릭 위치 선택 모드"
            >
              <button
                type="button"
                aria-pressed={selectionMode === "origin"}
                onClick={() => changeSelectionMode("origin")}
                className={`rounded-lg px-3 py-2 text-xs font-bold ${
                  selectionMode === "origin"
                    ? "bg-brand-600 text-white shadow-sm"
                    : "text-slate-600"
                }`}
              >
                출발지 찍기
              </button>
              <button
                type="button"
                aria-pressed={selectionMode === "destination"}
                onClick={() => changeSelectionMode("destination")}
                className={`rounded-lg px-3 py-2 text-xs font-bold ${
                  selectionMode === "destination"
                    ? "bg-sky-600 text-white shadow-sm"
                    : "text-slate-600"
                }`}
              >
                도착지 찍기
              </button>
            </div>
          </div>
        </div>
      )}
      {sdkState === "ready" ? (
        <div
          ref={mapElementRef}
          className="kakao-route-map h-[280px] w-full overflow-hidden rounded-2xl"
          aria-label="출발지, 도착지 및 따릉이 대여소 지도"
        />
      ) : (
        <div
          role={sdkState === "error" || sdkState === "missing" ? "alert" : "status"}
          className="flex h-[280px] items-center justify-center rounded-2xl bg-slate-100 px-5 text-center text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          {loadMessage}
        </div>
      )}
    </div>
  );
}
