import { prisma } from "@/shared/server/prisma";
import { TEST_SCHEMA } from "../setup/constants";

/**
 * 테스트마다 회원·주문·소개를 모두 지우고 번호를 1부터 다시 시작한다.
 * 테스트 전용 스키마일 때만 실행한다(개발 데이터를 지우는 사고를 막는다). 소개권 종류·관리자 계정 같은 기본 데이터는 남긴다.
 */
export async function resetDb(): Promise<void> {
  if (process.env.DB_SCHEMA !== TEST_SCHEMA) {
    throw new Error(`테스트 스키마(${TEST_SCHEMA})가 아니라서 데이터를 지우지 않아요: ${process.env.DB_SCHEMA}`);
  }

  const tables = ["member_accounts", "payment_tickets", "payment_purchases", "payment_refunds"].map((t) => `"${TEST_SCHEMA}"."${t}"`).join(", "); // 어댑터는 search_path 를 쓰지 않아 스키마 이름을 직접 적는다
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

/** 마이그레이션이 넣어 둔 최고 관리자(지급·소개를 하는 운영진). */
export async function adminId(): Promise<number> {
  const admin = await prisma.adminAccount.findFirstOrThrow({ orderBy: { id: "asc" }, select: { id: true } });

  return Number(admin.id);
}

/** 이름이 name 인 소개권 종류의 번호(Basic = 소개 8명). */
export async function planId(name = "Basic"): Promise<number> {
  const plan = await prisma.ticketPlan.findFirstOrThrow({ where: { name }, select: { id: true } });

  return Number(plan.id);
}

/** 이미 일어난 일처럼 보이게 시각을 과거로 돌린다(기한이 지난 상황을 만들 때 쓴다). */
export const daysAgo = (days: number): Date => new Date(Date.now() - days * 86_400_000);
