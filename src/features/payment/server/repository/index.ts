/**
 * 소개권·결제 저장소(Prisma). 테이블명(ticket_*, payment_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 회원이 받을 수 있는 소개 수(잔여)는 저장하지 않고 computeQuota 가 계산한다: 결제 완료된 소개권(운영진 지급 포함)의 소개 수 합계 - 운영진이 소개한 건수(source=admin).
 * 용도별 파일로 나눠 두고 여기서 모두 내보낸다. 밖에서는 항상 이 폴더(…/server/repository)로 import 한다.
 */

export * from "./plans";
export * from "./quota";
export * from "./tickets";
export * from "./refunds";
export * from "./purchases";
export * from "./pref-picks";
export * from "./revocations";
export * from "./sales";
export * from "./match-tickets";
