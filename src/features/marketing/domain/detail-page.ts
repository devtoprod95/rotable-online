/**
 * 외부 판매 플랫폼(프립·문토)에 올리는 상세페이지 이미지 설정. 단일 저장소.
 * 가격은 플랫폼마다 달라서 상세페이지에 숫자를 적지 않고 "플랫폼 판매가"로만 안내한다(가격의 원본은 각 플랫폼 상품 옵션).
 * 새 플랫폼은 여기 한 줄만 추가하면 관리자 상세페이지 화면의 선택지와 문구가 같이 바뀐다.
 * 플랫폼은 외부 경로 안내를 금지하므로 사이트 주소·오픈채팅은 그림에 넣지 않는다. 구매하면 운영진이 직접 연락해 가입 링크와 안내를 전한다.
 */
export const DETAIL_PLATFORMS = {
  frip:  { name: "프립" },
  munto: { name: "문토" },
} as const;

export type DetailPlatform = keyof typeof DETAIL_PLATFORMS;

export const DETAIL_PLATFORM_KEYS = Object.keys(DETAIL_PLATFORMS) as DetailPlatform[];

export const DEFAULT_DETAIL_PLATFORM: DetailPlatform = "frip";

/** 다운로드할 이미지의 최대 장수. 섹션 경계에서만 나눈다(글씨가 잘리지 않게). */
export const DETAIL_MAX_PARTS = 5;

export const isDetailPlatform = (value: unknown): value is DetailPlatform => typeof value === "string" && value in DETAIL_PLATFORMS;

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

/** 상세페이지 그림의 폭(CSS px)과 내보낼 때 배율. 640 × 2 = 가로 1280px 이미지. */
export const DETAIL_WIDTH = 640;
export const DETAIL_SCALE = 2;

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
