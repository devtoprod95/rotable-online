/**
 * 회원 도메인 저장소(Prisma). 테이블명(member_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * DB 의 BigInt id 는 이 파일에서 number 로 바꿔 밖으로 내보낸다.
 * 용도별 파일로 나눠 두고 여기서 모두 내보낸다. 밖에서는 항상 이 폴더(…/server/repository)로 import 한다.
 */

export * from "./auth";
export * from "./signup";
export * from "./photos";
export * from "./admin-list";
export * from "./admin-detail";
export * from "./profile";
export * from "./withdrawal";
