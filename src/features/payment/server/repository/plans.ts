import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/shared/server/prisma";

/** 소개권 종류와 결제 설정(가격·계좌·프립 링크). */

export interface PlanRow {
  id:           number;
  name:         string;
  profileCount: number;  // 소개 수. 평생소개권은 0
  price:        number;  // 결제 금액(원). 평생소개권도 이 값이 원본이다(결제 설정에서 고친다)
  unlimited:    boolean; // 평생소개권(소개 횟수 제한 없음). 한 계정에 한 번만 지급한다. 가격은 결제 설정에서 고친다
}

const toPlanRow = (r: { id: bigint; name: string; profileCount: number; price: number; unlimited: boolean }): PlanRow => ({ id: Number(r.id), name: r.name, profileCount: r.profileCount, price: r.price, unlimited: r.unlimited });

export interface PaymentSettings {
  matchTicketPrice: number;
  bankName:         string;
  bankAccount:      string;
  bankHolder:       string;
  prefPickPrice:    number;  // 선호 조건 1개 추가 가격(원). 결제받으면 운영진이 회원의 개수를 바꾼다
  fripUrl:          string;  // 프립 구매 링크. 빈 문자열이면 프립 구매 버튼을 보여 주지 않는다(프립의 가격·옵션은 프립 사이트가 원본)
}

/** 결제 설정·소개권 목록 캐시 태그. 결제 설정 저장 API 가 revalidateTag 로 지운다(소개권 가격도 같이 저장된다). */
export const PAYMENT_SETTINGS_TAG = "payment-settings";

/** 소개권 목록. 관리자만 바꾸는 값이라 서버 메모리에 캐시한다(저장하면 바로 지움, DB 를 직접 고치면 최대 1시간 뒤 반영). */
export async function listPlans(): Promise<PlanRow[]> {
  "use cache";
  cacheTag(PAYMENT_SETTINGS_TAG);
  cacheLife("hours");

  const rows = await prisma.ticketPlan.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });

  return rows.map(toPlanRow);
}

/** 평생소개권 가격(원). 원본은 ticket_plans.price(unlimited 행). 랜딩·소개권 화면·상세페이지·멘트가 같이 읽는다. 행이 없으면 0. */
export async function getLifetimePrice(): Promise<number> {
  return (await listPlans()).find((p) => p.unlimited)?.price ?? 0;
}

export async function findPlan(id: number): Promise<PlanRow | null> {
  const row = await prisma.ticketPlan.findUnique({ where: { id } });

  return row ? toPlanRow(row) : null;
}

/** 결제 설정(한 행). 행이 없으면 DB 기본값으로 만든다. listPlans 와 같은 태그로 캐시한다. */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  "use cache";
  cacheTag(PAYMENT_SETTINGS_TAG);
  cacheLife("hours");

  const row = await prisma.paymentSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  return { matchTicketPrice: row.matchTicketPrice, bankName: row.bankName, bankAccount: row.bankAccount, bankHolder: row.bankHolder, prefPickPrice: row.prefPickPrice, fripUrl: row.fripUrl };
}

/** 결제 설정과 소개권 가격을 한 번에 저장한다. */
export async function updatePaymentSettings(settings: PaymentSettings, planPrices: { id: number; price: number }[]): Promise<void> {
  await prisma.$transaction([
    prisma.paymentSetting.upsert({ where: { id: 1 }, update: settings, create: { id: 1, ...settings } }),
    ...planPrices.map((p) => prisma.ticketPlan.update({ where: { id: p.id }, data: { price: p.price } })),
  ]);
}
