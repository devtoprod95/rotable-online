import { RECOMMEND_LIMITS, isRecommendSortKey } from "@/features/introduction/domain/recommend-settings";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { revalidateTag } from "next/cache";
import { RECOMMEND_SETTINGS_TAG, updateRecommendSettings } from "@/features/introduction/server/recommend-settings";
import { readJsonBody } from "@/shared/lib/read-json-body";

const inRange = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

/**
 * 추천 설정 저장(최고관리자 전용).
 * body: { sortKeys: 켠 정렬 기준 키를 우선순위대로(RECOMMEND_SORTS, 중복 없이), recentActiveDays, chosenPoints }
 */
export async function PUT(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const body     = await readJsonBody(request);
  const sortKeys = Array.isArray(body?.sortKeys) ? body.sortKeys : null;

  if (sortKeys === null || !sortKeys.every(isRecommendSortKey) || new Set(sortKeys).size !== sortKeys.length) {
    return apiFail("정렬 기준을 다시 확인해 주세요.");
  }

  if (!inRange(body?.recentActiveDays, RECOMMEND_LIMITS.RECENT_DAYS_MIN, RECOMMEND_LIMITS.RECENT_DAYS_MAX)) {
    return apiFail(`최근 접속 기간은 ${RECOMMEND_LIMITS.RECENT_DAYS_MIN}~${RECOMMEND_LIMITS.RECENT_DAYS_MAX}일로 정해 주세요.`);
  }

  if (!inRange(body?.chosenPoints, RECOMMEND_LIMITS.CHOSEN_POINTS_MIN, RECOMMEND_LIMITS.CHOSEN_POINTS_MAX)) {
    return apiFail(`매칭 희망 점수는 ${RECOMMEND_LIMITS.CHOSEN_POINTS_MIN}~${RECOMMEND_LIMITS.CHOSEN_POINTS_MAX}점으로 정해 주세요.`);
  }

  await updateRecommendSettings({ sortKeys, recentActiveDays: body.recentActiveDays, chosenPoints: body.chosenPoints }, admin.adminId);
  revalidateTag(RECOMMEND_SETTINGS_TAG, { expire: 0 }); // 다음 소개 후보부터 새 순서

  return apiSuccess(null, "추천 설정을 저장했어요. 다음에 소개 후보를 열 때부터 적용돼요.");
}
