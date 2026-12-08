import { OPEN_EVENT } from "@/features/payment/domain/payment";

/**
 * 외부 판매 플랫폼(프립·문토)에 올리는 상세페이지 이미지 설정. 단일 저장소.
 * 가격은 플랫폼마다 달라서 상세페이지에 숫자를 적지 않고 "플랫폼 판매가"로만 안내한다(가격의 원본은 각 플랫폼 상품 옵션).
 * 새 플랫폼은 여기 한 줄만 추가하면 관리자 상세페이지 화면의 선택지와 문구가 같이 바뀐다.
 * fixedPrice = 그 플랫폼에 올리는 고정 참가비(원). 오픈 기념 이벤트 참가비(OPEN_EVENT.price)를 프립·문토 모두 같게 쓴다(문토는 1만원을 받아야 한다). null 이면 이용권 판매가를 따르는 플랫폼.
 * 정액이면 판매가·구매·환불 문구 대신 "오픈 기념 이벤트 + 참가비" 안내를 그린다(DetailPageArtwork). 무료로 올리지 않으므로 "무료" 표현은 쓰지 않는다.
 * 플랫폼은 외부 경로 안내를 금지하므로 사이트 주소·오픈채팅은 그림에 넣지 않는다. 구매하면 운영진이 직접 연락해 가입 링크와 안내를 전한다.
 */
/** sliceHeight: 한 장의 최대 세로(px, 저장 배율 적용 후). 섹션 경계에서 묶어 이 높이를 넘지 않게 자르고, 섹션 하나가 이보다 길 때만 그 섹션 안에서 자른다. null = 섹션 경계에서 최대 DETAIL_MAX_PARTS 장. */
export const DETAIL_PLATFORMS: Record<"frip" | "munto", { name: string; sliceHeight: number | null; fixedPrice: number | null }> = {
  frip:  { name: "프립", sliceHeight: null, fixedPrice: OPEN_EVENT.price }, // 프립이 긴 이미지를 줄여 저장하던 문제를 고쳐(2026-12-07) 문토와 같이 섹션 경계에서 최대 DETAIL_MAX_PARTS 장
  munto: { name: "문토", sliceHeight: null, fixedPrice: OPEN_EVENT.price }, // null = 섹션 경계에서 최대 DETAIL_MAX_PARTS 장
};

export type DetailPlatform = keyof typeof DETAIL_PLATFORMS;

export const DETAIL_PLATFORM_KEYS = Object.keys(DETAIL_PLATFORMS) as DetailPlatform[];

export const DEFAULT_DETAIL_PLATFORM: DetailPlatform = "frip";

/** 다운로드할 이미지의 최대 장수. 섹션 경계에서만 나눈다(글씨가 잘리지 않게). */
export const DETAIL_MAX_PARTS = 5;

/** 한 장 파일 크기 상한(바이트, 10MB). 판매 플랫폼 업로드 한도에 맞춰, 넘는 장만 가로세로를 같은 비율로 조금씩 줄여 이 크기 안으로 맞춘다. */
export const DETAIL_MAX_BYTES = 10 * 1024 * 1024;

export const isDetailPlatform = (value: unknown): value is DetailPlatform => typeof value === "string" && value in DETAIL_PLATFORMS;

/** 오프라인 로테이블 신청 주소 길이 상한(marketing_settings.offline_event_url VARCHAR(300)). */
export const OFFLINE_EVENT_URL_MAX = 300;

export const DETAIL_LIMITS = {
  TITLE_MAX: 100,       // marketing_detail_pages.title VARCHAR(100)
  HTML_MAX:  1_000_000, // 저장할 HTML 글자 수 상한
} as const;

/**
 * 미리보기에 넣기 전에 HTML 에서 실행되는 부분(script·iframe·on* 속성·javascript: 주소)을 뺀다.
 * 최고관리자만 쓰는 화면이지만, 붙여 넣은 HTML 이 관리자 화면에서 스크립트를 실행하지 않게 한다.
 */
export function sanitizeDetailHtml(html: string): string {
  return html
    .replace(/<(script|iframe|object|embed)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|iframe|object|embed)\b[^>]*\/?>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, "$1=$2#$2");
}

/**
 * 상세페이지 그림의 폭(CSS px)과 저장 배율. 폭 1080px 로 그리고 **정수 배율 3배(가로 3240px)** 무손실 PNG 로 저장한다.
 * 1.39배처럼 정수가 아닌 배율은 글자·선이 픽셀 경계에 걸려 살짝 번진다. 3배로 또렷하게 그려 두면 프립이 1500px 로 줄일 때도 더 선명하게 남는다.
 * 장이 아주 길면 브라우저 캔버스 한도 때문에 배율이 자동으로 낮아진다(safeScale). 한 번에 받는 모든 장은 같은 배율을 쓴다.
 */
export const DETAIL_WIDTH        = 1080;
export const DETAIL_SCALE        = 3;
export const DETAIL_EXPORT_WIDTH = DETAIL_WIDTH * DETAIL_SCALE;

/**
 * 섹션 높이 목록을 묶어, 묶음마다 높이가 maxHeight 를 넘지 않게 한다(섹션 경계에서만 나눔). 섹션 하나가 maxHeight 보다 길면 그 섹션 혼자 한 묶음이다.
 * 먼저 앞에서부터 채워 필요한 최소 장수를 구하고, 같은 장수로 높이가 고르게 나뉘는 경계(splitSections)가 한도를 지키면 그것을 쓴다.
 * 앞에서부터 꽉 채우면 마지막 장만 아주 짧아지는데, 고르게 나누면 장마다 길이가 비슷해 이어 붙였을 때 자연스럽다.
 * 반환값은 묶음마다 [시작 섹션, 끝 섹션(포함하지 않음)].
 */
export function packSections(heights: readonly number[], maxHeight: number): [number, number][] {
  const greedy: [number, number][] = [];
  let start = 0;
  let sum   = 0;
  heights.forEach((h, i) => {
    if (i > start && sum + h > maxHeight) {
      greedy.push([start, i]);
      start = i;
      sum   = 0;
    }
    sum += h;
  });
  if (heights.length > 0) {
    greedy.push([start, heights.length]);
  }

  const even = splitSections(heights, greedy.length);
  const fits = even.every(([from, to]) => to - from === 1 || heights.slice(from, to).reduce((total, h) => total + h, 0) <= maxHeight);

  return fits ? even : greedy;
}

/**
 * 섹션 높이 목록을 최대 maxParts 묶음으로 나눈다. 각 묶음의 높이가 비슷해지도록, 전체를 n 등분한 지점에 가장 가까운 섹션 경계에서 자른다.
 * 반환값은 묶음마다 [시작 섹션, 끝 섹션(포함하지 않음)].
 */
export function splitSections(heights: readonly number[], maxParts: number): [number, number][] {
  const parts = Math.max(1, Math.min(maxParts, heights.length));
  const total = heights.reduce((sum, h) => sum + h, 0);
  const ends: number[] = []; // 각 섹션 끝의 누적 높이
  heights.reduce((sum, h) => (ends.push(sum + h), sum + h), 0);

  const cuts: number[] = [];
  for (let k = 1; k < parts; k++) {
    const target = (total * k) / parts;
    const min    = (cuts[cuts.length - 1] ?? 0) + 1;            // 앞 묶음보다 뒤
    const max    = heights.length - (parts - k);                 // 뒤 묶음마다 섹션이 하나는 남게
    let best     = min;
    for (let i = min; i <= max; i++) {
      if (Math.abs(ends[i - 1] - target) < Math.abs(ends[best - 1] - target)) {
        best = i;
      }
    }
    cuts.push(best);
  }

  const bounds = [0, ...cuts, heights.length];

  return bounds.slice(0, -1).map((start, i) => [start, bounds[i + 1]]);
}
