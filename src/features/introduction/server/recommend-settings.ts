import "server-only";
import { isRecommendSortKey, type RecommendSettings } from "@/features/introduction/domain/recommend-settings";
import { prisma } from "@/shared/server/prisma";

/** 추천 설정 저장소(match_settings 한 행). 행이 없으면 DB 기본값으로 만든다(기본값의 원본은 컬럼 DEFAULT). */

type SettingsDb = Pick<typeof prisma, "matchSetting">;

export async function getRecommendSettings(db: SettingsDb = prisma): Promise<RecommendSettings & { updatedAt: Date; adminName: string | null }> {
  const row = await db.matchSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 }, include: { admin: { select: { name: true } } } });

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
