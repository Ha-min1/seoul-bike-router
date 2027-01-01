interface KakaoLatLng {
  getLat(): number;
  getLng(): number;
}

interface KakaoLatLngBounds {
  extend(point: KakaoLatLng): void;
}

interface KakaoMapInstance {
  setBounds(bounds: KakaoLatLngBounds): void;
  setCenter(center: KakaoLatLng): void;
}

interface KakaoMapOverlay {
  setMap(map: KakaoMapInstance | null): void;
}

interface KakaoMapClickEvent {
  latLng: KakaoLatLng;
}

interface KakaoAddressResult {
  address?: {
    address_name?: string;
    region_3depth_name?: string;
  };
  road_address?: {
    address_name?: string;
  };
}

interface KakaoGeocoder {
  coord2Address(
    longitude: number,
    latitude: number,
    callback: (results: KakaoAddressResult[], status: string) => void,
  ): void;
}

interface KakaoPlaceResult {
  place_name: string;
  x: string;
  y: string;
}

interface KakaoPlaces {
  keywordSearch(
    keyword: string,
    callback: (results: KakaoPlaceResult[], status: string) => void,
  ): void;
}

interface KakaoMapSdk {
  maps: {
    load(callback: () => void): void;
    Map: new (
      container: HTMLElement,
      options: { center: KakaoLatLng; level: number },
    ) => KakaoMapInstance;
    LatLng: new (latitude: number, longitude: number) => KakaoLatLng;
    LatLngBounds: new () => KakaoLatLngBounds;
    CustomOverlay: new (options: {
      map: KakaoMapInstance;
      position: KakaoLatLng;
      content: HTMLElement;
      yAnchor?: number;
      clickable?: boolean;
    }) => KakaoMapOverlay;
    Polyline: new (options: {
      map: KakaoMapInstance;
      path: KakaoLatLng[];
      strokeWeight: number;
      strokeColor: string;
      strokeOpacity: number;
      strokeStyle: "solid" | "dash";
    }) => KakaoMapOverlay;
    event: {
      addListener(
        target: KakaoMapInstance,
        event: string,
        callback: (event: KakaoMapClickEvent) => void,
      ): void;
      removeListener(
        target: KakaoMapInstance,
        event: string,
        callback: (event: KakaoMapClickEvent) => void,
      ): void;
    };
    services: {
      Geocoder: new () => KakaoGeocoder;
      Places: new () => KakaoPlaces;
      Status: { OK: string };
    };
  };
}

interface Window {
  kakao?: KakaoMapSdk;
}
