import type { Station } from "@/lib/models/Station";

/** Creates an external bicycle-route link for a pair of stations. */
export interface MapLinkProvider {
  /** Build a bicycle route URL for browser or mobile-app navigation. */
  buildBicycleRouteUrl(
    start: Station,
    end: Station,
    isMobile?: boolean,
  ): string;
}

/** Kakao bicycle directions deep link and web route page. */
export class KakaoMapLinkProvider implements MapLinkProvider {
  /** Return Kakao's native URI on mobile or its bicycle route URL on desktop. */
  buildBicycleRouteUrl(
    start: Station,
    end: Station,
    isMobile = false,
  ): string {
    if (isMobile) {
      return `kakaomap://route?sp=${start.lat},${start.lng}&ep=${end.lat},${end.lng}&by=BICYCLE`;
    }
    return `https://map.kakao.com/link/by/bicycle/${encodeURIComponent(start.name)},${start.lat},${start.lng}/${encodeURIComponent(end.name)},${end.lat},${end.lng}`;
  }
}

/** Naver bicycle directions deep link with a web fallback. */
export class NaverMapLinkProvider implements MapLinkProvider {
  /** Return Naver's native URI on mobile or its web directions URL on desktop. */
  buildBicycleRouteUrl(
    start: Station,
    end: Station,
    isMobile = false,
  ): string {
    if (isMobile) {
      const appName = encodeURIComponent("seoul-bike-router.vercel.app");
      return `nmap://route/bicycle?slat=${start.lat}&slng=${start.lng}&sname=${encodeURIComponent(start.name)}&dlat=${end.lat}&dlng=${end.lng}&dname=${encodeURIComponent(end.name)}&appname=${appName}`;
    }
    return `https://map.naver.com/p/directions/${start.lng},${start.lat},${encodeURIComponent(start.name)}/${end.lng},${end.lat},${encodeURIComponent(end.name)}/-/bicycle`;
  }
}
