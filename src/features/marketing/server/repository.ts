import "server-only";
import { DETAIL_LIMITS, isDetailPlatform, type DetailPlatform } from "@/features/marketing/domain/detail-page";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/shared/server/prisma";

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
