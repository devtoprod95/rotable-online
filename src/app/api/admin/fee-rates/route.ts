import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { isPayMethod } from "@/features/payment/domain/payment";
import { FEE_RATE_MAX } from "@/features/payment/domain/sales";
import { deleteFeeRate, saveFeeRate } from "@/features/payment/server/repository";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 수수료율 저장(매출 화면의 수수료율 카드). 결제 관리 권한이 필요하다.
 * POST body: { method: "bank" | "frip" | "munto", ratePercent: 0~100, startsOn: "YYYY-MM-DD" } — 그날부터 이 비율. 같은 날이 있으면 비율만 바꾼다.
 * DELETE body: { id } — 잘못 넣은 행을 지운다(결제수단마다 마지막 한 행은 남긴다).
 */
export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const body     = await readJsonBody(request);
  const rate     = Number(body?.ratePercent);
  const startsOn = typeof body?.startsOn === "string" ? body.startsOn : "";
  const validDay = /^\d{4}-\d{2}-\d{2}$/.test(startsOn) && !Number.isNaN(new Date(`${startsOn}T00:00:00Z`).getTime()) && new Date(`${startsOn}T00:00:00Z`).toISOString().slice(0, 10) === startsOn;

  if (!isPayMethod(body?.method) || !Number.isInteger(rate) || rate < 0 || rate > FEE_RATE_MAX || !validDay) {
    return apiFail(`결제수단, 수수료율(0~${FEE_RATE_MAX}%), 적용 시작일을 확인해 주세요.`);
  }

  await saveFeeRate(body.method, rate, startsOn);

  return apiSuccess(null, "수수료율을 저장했어요.");
}

export async function DELETE(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = Number((await readJsonBody(request))?.id);
  if (!Number.isInteger(id) || id < 1) {
    return apiFail("수수료율 정보를 확인하지 못했어요.");
  }

  return (await deleteFeeRate(id)) ? apiSuccess(null, "지웠어요.") : apiFail("결제수단마다 수수료율 한 개는 남아 있어야 해요.", 409);
}
