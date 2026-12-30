import "server-only";
import { cache } from "react";
import { OPEN_EVENT } from "@/features/payment/domain/payment";
import { DETAIL_LIMITS, DETAIL_PLATFORMS, DETAIL_PRICE_MAX, editableDefs, isDetailPlatform, resolveOptions, type DetailOption, type DetailPlatform, type DetailPriceRow } from "@/features/marketing/domain/detail-page";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/shared/server/prisma";
import { getLifetimePrice } from "@/features/payment/server/repository";

/** 상세페이지 저장본 저장소(Prisma). 테이블명(marketing_detail_pages)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다. */

export interface DetailPageSummary {
  id:        number;
  platform:  DetailPlatform;
  title:     string;
  adminName: string | null; // NULL = 저장한 관리자 계정이 지워짐
  updatedAt: Date;
}

export interface DetailPageSave extends DetailPageSummary {
  html: string;
}

export type DetailSaveInput = { platform: DetailPlatform; title: string; html: string };

const SUMMARY_SELECT = { id: true, platform: true, title: true, updatedAt: true, admin: { select: { name: true } } } as const;

type SummaryRow = { id: bigint; platform: string; title: string; updatedAt: Date; admin: { name: string } | null };

const toSummary = (row: SummaryRow): DetailPageSummary => ({
  id:        Number(row.id),
  platform:  isDetailPlatform(row.platform) ? row.platform : "frip",
  title:     row.title,
  adminName: row.admin?.name ?? null,
  updatedAt: row.updatedAt,
});

/** 입력 확인. 통과하면 다듬은 값, 아니면 안내 문구. */
export function parseDetailSave(body: Record<string, unknown>): DetailSaveInput | string {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const html  = typeof body.html === "string" ? body.html : "";

  if (!isDetailPlatform(body.platform)) {
    return "플랫폼을 다시 골라 주세요.";
  }
  if (title === "" || title.length > DETAIL_LIMITS.TITLE_MAX) {
    return `저장 이름을 1~${DETAIL_LIMITS.TITLE_MAX}자로 적어 주세요.`;
  }
  if (html.trim() === "" || html.length > DETAIL_LIMITS.HTML_MAX) {
    return "상세페이지 내용이 비어 있거나 너무 길어요.";
  }

  return { platform: body.platform, title, html };
}

/** 저장 목록(최근 저장순). 내용(html)은 불러올 때 따로 읽는다. */
export async function listDetailPages(): Promise<DetailPageSummary[]> {
  const rows = await prisma.marketingDetailPage.findMany({ select: SUMMARY_SELECT, orderBy: [{ updatedAt: "desc" }, { id: "desc" }] });

  return rows.map(toSummary);
}

export async function findDetailPage(id: number): Promise<DetailPageSave | null> {
  const row = await prisma.marketingDetailPage.findUnique({ where: { id }, select: { ...SUMMARY_SELECT, html: true } });

  return row === null ? null : { ...toSummary(row), html: row.html };
}

export async function createDetailPage(input: DetailSaveInput, adminId: number): Promise<number> {
  const row = await prisma.marketingDetailPage.create({ data: { ...input, adminId }, select: { id: true } });

  return Number(row.id);
}

/** 고쳐 저장. 없으면 false. */
export async function updateDetailPage(id: number, input: DetailSaveInput, adminId: number): Promise<boolean> {
  const result = await prisma.marketingDetailPage.updateMany({ where: { id }, data: { ...input, adminId } });

  return result.count > 0;
}

export async function deleteDetailPage(id: number): Promise<boolean> {
  const result = await prisma.marketingDetailPage.deleteMany({ where: { id } });

  return result.count > 0;
}

/** 홍보 설정 캐시 태그. 저장 API 가 revalidateTag 로 지운다. */
export const MARKETING_SETTINGS_TAG = "marketing-settings";

/**
 * 홍보 설정(marketing_settings 한 행). 행이 없으면 DB 기본값으로 만든다(기본 주소의 원본은 컬럼 DEFAULT).
 * 서버 메모리에 캐시한다(관리자만 바꾸는 값). 관리자가 저장하면 바로 지워지고, DB 를 직접 고쳤을 때는 최대 1시간 뒤 반영된다(cacheLife "hours").
 */
export async function getOfflineEventUrl(): Promise<string> {
  "use cache";
  cacheTag(MARKETING_SETTINGS_TAG);
  cacheLife("hours");

  const row = await prisma.marketingSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  return row.offlineEventUrl;
}

export async function updateOfflineEventUrl(url: string, adminId: number): Promise<void> {
  await prisma.marketingSetting.upsert({ where: { id: 1 }, update: { offlineEventUrl: url, adminId }, create: { id: 1, offlineEventUrl: url, adminId } });
}

/** 플랫폼 상품 옵션(구성은 코드, 가격은 marketing_platform_prices). 옵션이 없는 플랫폼(문토·네이버)은 빈 배열. */
export async function getPlatformOptions(platform: DetailPlatform): Promise<DetailOption[]> {
  const defs = DETAIL_PLATFORMS[platform].optionDefs;
  if (defs === null) {
    return [];
  }
  const [rows, lifetimePrice] = await Promise.all([
    prisma.marketingPlatformPrice.findMany({ where: { platform }, select: { optionKey: true, listPrice: true, price: true } }),
    getLifetimePrice(),
  ]);

  return resolveOptions(defs, rows.map((r) => ({ key: r.optionKey, list: r.listPrice, price: r.price })), lifetimePrice);
}

/** 랜딩·주문·문의·운영 정책이 같은 이벤트 가격을 쓴다. 한 요청 안에서는 한 번만 읽는다. */
export const getOpenEventItems = cache(async () => {
  const options = await getPlatformOptions("frip");

  return OPEN_EVENT.items.map((item) => ({
    ...item,
    price: options.find((o) => o.key === item.key)!.price,
  }));
});

export type PlatformPricesInput = { platform: DetailPlatform; prices: DetailPriceRow[] };

/** 입력 확인. 그 플랫폼에서 고칠 수 있는 옵션의 가격이 빠짐없이 있어야 한다. 통과하면 다듬은 값, 아니면 안내 문구. */
export function parsePlatformPrices(body: Record<string, unknown>): PlatformPricesInput | string {
  if (!isDetailPlatform(body.platform)) {
    return "플랫폼을 다시 골라 주세요.";
  }
  const defs = editableDefs(DETAIL_PLATFORMS[body.platform].optionDefs);
  const rows = Array.isArray(body.prices) ? body.prices : [];
  const prices: DetailPriceRow[] = [];

  for (const { key, group } of defs) {
    const row   = rows.find((r): r is Record<string, unknown> => typeof r === "object" && r !== null && (r as Record<string, unknown>).key === key);
    const list  = row?.list;
    const price = row?.price;
    const valid = (n: unknown, min: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= min && n <= DETAIL_PRICE_MAX;

    if (!valid(list, 0) || !valid(price, group === "event" ? 0 : 1)) {
      return `정가는 0원 이상, 판매가는 이벤트 상품 0원 이상, 그 외 1원 이상으로 적어 주세요(최대 ${DETAIL_PRICE_MAX.toLocaleString("ko-KR")}원).`;
    }
    if (list !== 0 && list < price) {
      return "정가는 판매가보다 낮을 수 없어요. 정가가 없으면 0으로 두세요.";
    }
    prices.push({ key, list, price });
  }

  return { platform: body.platform, prices };
}

/** 가격 저장. 행이 없으면 만든다. */
export async function savePlatformPrices({ platform, prices }: PlatformPricesInput, adminId: number): Promise<void> {
  await prisma.$transaction(
    prices.map((p) => prisma.marketingPlatformPrice.upsert({
      where:  { platform_optionKey: { platform, optionKey: p.key } },
      update: { listPrice: p.list, price: p.price, adminId },
      create: { platform, optionKey: p.key, listPrice: p.list, price: p.price, adminId },
    })),
  );
}
