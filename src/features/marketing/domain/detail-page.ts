import { OPEN_EVENT, formatPrice } from "@/features/payment/domain/payment";

/**
 * 외부 판매·초대 플랫폼(프립·문토·네이버)에 올리는 상세페이지 이미지 설정. 단일 저장소.
 * 가격은 플랫폼마다 달라서 상세페이지에 숫자를 적지 않고 "플랫폼 판매가"로만 안내한다(가격의 원본은 각 플랫폼 상품 옵션).
 * 새 플랫폼은 여기 한 줄만 추가하면 관리자 상세페이지 화면의 선택지와 문구가 같이 바뀐다.
 * fixedFee = 평생소개권 가격(DB ticket_plans.price) 하나를 참가비로 올리는 플랫폼(문토·네이버). 가격은 서버가 읽어 lifetimePrice 로 넘긴다.
 * null 이면 옵션(optionDefs)으로 여러 상품을 파는 플랫폼이다(프립: 오픈 이벤트 2종·소개권 3종·매칭권·선호 조건 추가). 옵션 가격은 DB(marketing_platform_prices)가 원본이다.
 * 정액이면 판매가·구매·환불 문구 대신 "오픈 기간 이벤트(평생소개권) + 참가비" 안내를 그린다(DetailPageArtwork).
 * 플랫폼은 외부 경로 안내를 금지하므로 사이트 주소·오픈채팅은 그림에 넣지 않는다. 구매하면 운영진이 직접 연락해 가입 링크와 안내를 전한다.
 */
/**
 * 판매 플랫폼 상품 옵션 한 줄(상세페이지의 가격표). 이름·설명·구성(Def)은 코드가 원본이고, 가격은 DB(marketing_platform_prices)가 원본이다.
 * 가격은 관리자 상세페이지 화면의 "판매 가격"에서 고치고, 서버가 읽어 DetailOption 으로 합쳐 화면·멘트에 넘긴다(resolveOptions). 서비스 안의 소개권 가격 ticket_plans.price 와는 별개.
 * key = 가격 행의 option_key. group: event = 오픈 기간 이벤트(택1), plan = 소개권, extra = 따로 사는 것. plan 은 ticket_plans 의 소개권 이름(소개 수는 DB 에서 읽는다).
 * once = 한 계정에 한 번만 살 수 있음. lifetime = 가격의 원본이 평생소개권(ticket_plans.price, 결제 설정)인 옵션이라 이 화면에서 고치지 않는다.
 */
export interface DetailOptionDef {
  key:         string;
  group:       "event" | "plan" | "extra";
  name:        string;
  plan:        string | null;
  body:        string;
  once?:       boolean;
  lifetime?:   true;
}

/** list = 정가(없으면 null, 줄 그어 보여 준다). */
export interface DetailOption extends DetailOptionDef {
  list:  number | null;
  price: number;
}

/** 프립 상품 옵션 구성(2026-12-09 기준). 옵션 이름 앞의 [리뷰약속]은 후기 작성을 약속하면 받는 특가라 가격표에 "리뷰 약속 특가"로 밝힌다. */
const FRIP_OPTION_DEFS: readonly DetailOptionDef[] = [
  { key: OPEN_EVENT.items[0].key, group: "event", name: OPEN_EVENT.items[0].name, plan: null,       body: "소개 횟수 제한 없음 · 선호 조건 1개",       once: true, lifetime: true },
  { key: OPEN_EVENT.items[1].key, group: "event", name: OPEN_EVENT.items[1].name, plan: "Basic",    body: "선호 조건 1개 · 매칭권 1회 포함" },
  { key: "plan-basic",     group: "plan",  name: "Basic 소개권",               plan: "Basic",    body: "선호 조건 1개" },
  { key: "plan-standard",  group: "plan",  name: "Standard 소개권",            plan: "Standard", body: "선호 조건 1개" },
  { key: "plan-premium",   group: "plan",  name: "Premium 소개권",             plan: "Premium",  body: "선호 조건 1개" },
  { key: "match",          group: "extra", name: "매칭권",                     plan: null,       body: "서로 매칭 희망이 되면 연락처 공개에 써요" },
  { key: "pick",           group: "extra", name: "선호 조건 1개 추가",         plan: null,       body: "한 번 늘리면 소개권과 관계없이 계속 써요" },
];

/** 가격 행(DB) 하나. list 0 = 정가 없음. */
export interface DetailPriceRow {
  key:   string;
  list:  number;
  price: number;
}

/** 옵션 구성(Def)과 DB 가격을 합친다. 가격 행이 없는 옵션은 0원으로 보인다(마이그레이션이 처음 값을 넣는다). 평생소개권 옵션은 lifetimePrice. */
export function resolveOptions(defs: readonly DetailOptionDef[] | null, rows: readonly DetailPriceRow[], lifetimePrice: number): DetailOption[] {
  return (defs ?? []).map((def) => {
    const row = rows.find((r) => r.key === def.key);

    const price = def.lifetime ? lifetimePrice : row?.price ?? 0;

    return { ...def, list: price === 0 || def.lifetime || !row || row.list === 0 ? null : row.list, price };
  });
}

/** 화면에서 가격을 고칠 수 있는 옵션(평생소개권은 결제 설정에서 고치므로 뺀다). */
export const editableDefs = (defs: readonly DetailOptionDef[] | null): DetailOptionDef[] => (defs ?? []).filter((d) => !d.lifetime);

/** 가격 상한(원). 잘못된 입력 방지. */
export const DETAIL_PRICE_MAX = 10_000_000;


/** 이벤트 가격이 0원이면 무료, 그 외에는 만원 단위로 줄여 쓴다. */
export const feeText = (won: number): string => (won > 0 && won % 10_000 === 0 ? `${won / 10_000}만원` : formatPrice(won));

export const startingFeeText = (won: number): string => (won === 0 ? "무료로 시작" : `${feeText(won)}부터`);

/** 프립은 두 이벤트 판매가가 모두 0원일 때 무료 신청으로 안내한다. */
export const hasFreeEvent = (options: readonly DetailOption[]): boolean =>
  OPEN_EVENT.items.every((item) => options.some((o) => o.key === item.key && o.price === 0));

/** 할인율(정수 %). 정가가 없으면 null. */
export const discountRate = (o: DetailOption): number | null => (o.list === null || o.list <= o.price ? null : Math.round((1 - o.price / o.list) * 100));

/**
 * sliceHeight: 한 장의 최대 세로(px, 저장 배율 적용 후). 섹션 경계에서 이 높이를 넘지 않게 자르고,
 * 섹션 하나가 더 길 때만 그 안에서 자른다. null = 섹션 경계에서 최대 DETAIL_MAX_PARTS 장.
 */
/**
 * format: image = 상세페이지 그림을 이미지로 내려받아 올린다(프립). text = 이미지를 못 올려 글로 붙여 넣는다(문토, 복사하기만, buildDetailText).
 * claimIn: 무료 혜택을 받으려면 가입 뒤 어디에 말하면 되는지(네이버: 오픈채팅방). null 이면 그 플랫폼 채팅방이라 장소를 따로 밝히지 않는다.
 * inviteNote: 초대 멘트의 안내 주소 바로 아래에 덧붙이는 한 줄(네이버: 오프라인 일정도 함께 볼 수 있다는 안내). null 이면 넣지 않는다.
 * linkInIntro: 메시지에 외부 주소를 쓰면 플랫폼이 지워서(문토), 초대 멘트에 주소를 넣지 않고 클럽 소개글(buildClubIntro)의 안내 주소로 가도록 안내한다.
 * femaleFocus: 여성 회원을 우선 모집하는 글로 쓴다(문토). 이 플랫폼에서 신청한 여성 회원에게 매칭권 OPEN_EVENT.femaleMatchTickets 장을 더 지급한다.
 * freeEvent: 이 플랫폼에서 신청한 분께 오픈 기간 이벤트 상품(OPEN_EVENT.items) 중 하나를 무료로 준다(문토). 가입 후 원하는 상품을 말하면 운영진이 지급한다.
 * openChat: 카카오톡 오픈채팅방에 올리는 홍보 플랫폼. 상세페이지는 만들지 않고(DETAIL_PLATFORM_KEYS 에서 빠진다) 초대 멘트만 오픈채팅방용 문구(buildOpenChatInvite)로 쓴다.
 */
export const DETAIL_PLATFORMS: Record<"frip" | "munto" | "naver" | "openchat", { name: string; claimIn: string | null; inviteNote: string | null; linkInIntro: boolean; format: "image" | "text"; freeEvent: boolean; femaleFocus: boolean; sliceHeight: number | null; fixedFee: boolean; openChat: boolean; optionDefs: readonly DetailOptionDef[] | null }> = {
  frip:  { name: "프립", claimIn: null, inviteNote: null, linkInIntro: false, format: "image", freeEvent: false, femaleFocus: false, sliceHeight: null, fixedFee: false, openChat: false, optionDefs: FRIP_OPTION_DEFS }, // 프립이 긴 이미지를 줄여 저장하던 문제를 고쳐(2026-12-07) 섹션 경계에서 최대 DETAIL_MAX_PARTS 장
  naver: { name: "네이버", claimIn: "카카오톡 오픈채팅방", inviteNote: "안내 주소로 들어오시면 오프라인 로테이블 일정도 함께 있어요. 같이 구경해 보세요 👀", linkInIntro: false, format: "text",  freeEvent: true,  femaleFocus: false, sliceHeight: null, fixedFee: true,  openChat: false, optionDefs: null }, // 네이버도 문토처럼 무료로 초대한다(글로 붙여 넣고, 안내 멘트는 chat-guide.ts)
  munto: { name: "문토", claimIn: null, inviteNote: null, linkInIntro: true,  format: "text",  freeEvent: true,  femaleFocus: true,  sliceHeight: null, fixedFee: true,  openChat: false, optionDefs: null }, // 문토는 무료로 신청만 받고, 이용 방법·비용은 신청 후 운영진이 따로 안내한다(detail-text.ts)
  openchat: { name: "오픈채팅", claimIn: "안내 사이트의 카카오톡 오픈채팅방", inviteNote: null, linkInIntro: false, format: "text", freeEvent: true, femaleFocus: false, sliceHeight: null, fixedFee: true, openChat: true, optionDefs: null }, // 상세페이지 없음. 초대 멘트만 쓴다
};

export type DetailPlatform = keyof typeof DETAIL_PLATFORMS;

/** 상세페이지를 만드는 플랫폼(오픈채팅은 상세페이지가 없다). 상세페이지 화면의 선택지. */
export const DETAIL_PLATFORM_KEYS = (Object.keys(DETAIL_PLATFORMS) as DetailPlatform[]).filter((key) => !DETAIL_PLATFORMS[key].openChat);

/** 멘트를 만드는 플랫폼 전체(상세페이지가 없는 오픈채팅 포함). 멘트 화면의 선택지. */
export const CHAT_PLATFORM_KEYS = Object.keys(DETAIL_PLATFORMS) as DetailPlatform[];

export const DEFAULT_DETAIL_PLATFORM: DetailPlatform = "frip";

/**
 * 다운로드할 이미지의 최대 장수. 섹션 경계에서만 나눈다(글씨·카드가 잘리지 않고, 구역이 바뀌는 곳이라 이어 붙여도 자연스럽다).
 * 장을 잘게 나눌수록 한 장이 짧아져 캔버스 한도(safeScale)와 10MB 상한(toPngUnderLimit) 때문에 해상도를 줄일 일이 줄어든다(프립은 최대 10장).
 */
export const DETAIL_MAX_PARTS = 10;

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
