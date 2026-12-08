/**
 * 관리자 도메인 저장소(Prisma). 테이블명(admin_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다. 회원(member_*)과는 별개다.
 * DB 의 BigInt id 는 이 파일에서 number 로 바꿔 밖으로 내보낸다.
 * 용도별 파일로 나눠 두고 여기서 모두 내보낸다. 밖에서는 항상 이 폴더(…/server/repository)로 import 한다.
 */

export * from "./types";
export * from "./sessions";
export * from "./accounts";
export * from "./roles";
