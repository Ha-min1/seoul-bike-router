# seoul-bike-router

따릉이 대여소를 자동 매칭한 뒤 카카오맵 또는 네이버 지도의 자전거 길찾기로 연결하는 모바일 우선 웹앱입니다. 자체 길찾기 엔진은 포함하지 않습니다.

## 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다. Supabase 환경변수가 없으면 `src/data/stations.json`의 샘플 데이터를 사용합니다.

Supabase 사용 시 `.env.local`에 아래 값을 설정합니다.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_KAKAO_MAP_APP_KEY=your-kakao-javascript-key
```

그다음 Supabase SQL Editor에서 `supabase/schema.sql`을 실행하고 **Project Settings → API → Exposed schemas**에 `bike_link`를 추가합니다. 이 스키마의 RLS/권한은 배포 목적에 맞게 별도 설정하세요. 웹 클라이언트에는 anon key만 사용하고 service role key는 노출하지 마세요.

카카오 지도를 사용하려면 카카오 디벨로퍼스에서 JavaScript 키를 발급하고, 웹 플랫폼에 개발/배포 도메인을 등록하세요. `leaflet`, `react-leaflet`, `@types/leaflet` 의존성은 카카오 지도 SDK 전환으로 제거했습니다.

## 포함 기능

- Haversine 거리 계산 및 대여 가능/반납 여유 조건을 반영한 대여소 매칭
- 내 위치, 샘플 위치 및 좌표 직접 입력
- 상위 대여소 후보 교체용 모바일 바텀시트
- 카카오맵/네이버 지도 자전거 길찾기 딥링크
- 정적 JSON 저장소와 선택적 Supabase 저장소
