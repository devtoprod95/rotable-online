import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PAYMENT_LIMITS } from "@/features/payment/domain/payment";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { revalidateTag } from "next/cache";
import { PAYMENT_SETTINGS_TAG, listPlans, updatePaymentSettings } from "@/features/payment/server/repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

const isPrice = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= PAYMENT_LIMITS.PRICE_MAX;
const text    = (value: unknown, max: number): string | null => (typeof value === "string" && value.trim().length <= max ? value.trim() : null);

/**
 * 결제 설정 저장: 매칭권 가격, 입금 계좌, 프립 링크, 소개권별 가격, 선호 조건 1개 추가 가격.
 * body: { matchTicketPrice, prefPickPrice, fripUrl, bankName, bankAccount, bankHolder, plans: [{ id, price }] }
 * 가격 0 = 아직 정하지 않음.
 */
export async function PUT(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const body        = await readJsonBody(request);
  const bankName    = text(body?.bankName, PAYMENT_LIMITS.BANK_NAME_MAX);
  const bankAccount = text(body?.bankAccount, PAYMENT_LIMITS.BANK_ACCOUNT_MAX);
  const bankHolder  = text(body?.bankHolder, PAYMENT_LIMITS.BANK_HOLDER_MAX);

  const fripUrl = text(body?.fripUrl, PAYMENT_LIMITS.FRIP_URL_MAX);

  if (!isPrice(body?.matchTicketPrice) || !isPrice(body?.prefPickPrice) || fripUrl === null || (fripUrl !== "" && !/^https:\/\//.test(fripUrl)) || bankName === null || bankAccount === null || bankHolder === null) {
    return apiFail("매칭권·선호 조건 추가 가격, 프립 링크(https 주소 또는 비움)와 입금 계좌 정보를 다시 확인해 주세요.");
  }

  const plans = (await listPlans()).filter((p) => !p.unlimited); // 평생소개권 가격은 OPEN_EVENT.price 가 원본이라 여기서 고치지 않는다
  const given = Array.isArray(body?.plans) ? body.plans : [];
  const prices = plans.map((plan) => ({ id: plan.id, price: given.find((p: { id?: unknown }) => p?.id === plan.id)?.price }));
  if (prices.some((p) => !isPrice(p.price))) {
    return apiFail("소개권 가격을 모두 0 이상의 숫자로 입력해 주세요.");
  }

  await updatePaymentSettings(
    { matchTicketPrice: body.matchTicketPrice, prefPickPrice: body.prefPickPrice, fripUrl, bankName, bankAccount, bankHolder },
    prices as { id: number; price: number }[],
  );
  revalidateTag(PAYMENT_SETTINGS_TAG, { expire: 0 }); // 다음 요청부터 새 가격·계좌

  return apiSuccess(null, "결제 설정을 저장했어요.");
}
