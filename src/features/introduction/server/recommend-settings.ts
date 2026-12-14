import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isRecommendSortKey, type RecommendSettings } from "@/features/introduction/domain/recommend-settings";
import { prisma } from "@/shared/server/prisma";

/** 추천 설정 저장소(match_settings 한 행). 행이 없으면 DB 기본값으로 만든다(기본값의 원본은 컬럼 DEFAULT). */

/** 추천 설정 캐시 태그. 저장 API 가 revalidateTag 로 지운다. */
export const RECOMMEND_SETTINGS_TAG = "recommend-settings";

/** 서버 메모리에 캐시한다(관리자만 바꾸는 값). 저장하면 바로 지워지고, DB 를 직접 고치면 최대 1시간 뒤 반영된다. */
export async function getRecommendSettings(): Promise<RecommendSettings & { updatedAt: Date; adminName: string | null }> {
  "use cache";
  cacheTag(RECOMMEND_SETTINGS_TAG);
  cacheLife("hours");

  return readRecommendSettings();
}

/** 캐시 없이 DB 에서 읽는다. 요청 밖(예약 작업)에서는 캐시 함수를 쓰지 않고 이것을 쓴다. */
export async function readRecommendSettings(): Promise<RecommendSettings & { updatedAt: Date; adminName: string | null }> {
  const row = await prisma.matchSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 }, include: { admin: { select: { name: true } } } });

  return {
    sortKeys:         row.sortKeys.filter(isRecommendSortKey), // 코드에서 없어진 키는 무시한다
    recentActiveDays: row.recentActiveDays,
    chosenPoints:     row.chosenPoints,
    updatedAt:        row.updatedAt,
    adminName:        row.admin?.name ?? null,
  };
}

export async function updateRecommendSettings(settings: RecommendSettings, adminId: number): Promise<void> {
  const data = { sortKeys: settings.sortKeys, recentActiveDays: settings.recentActiveDays, chosenPoints: settings.chosenPoints, adminId };
  await prisma.matchSetting.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
}
