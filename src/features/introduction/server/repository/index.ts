/**
 * 소개 저장소(Prisma). 테이블명(match_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 소개 1행 = member 에게 target 을 소개한 것(source=reply 는 나를 선택한 분에게 회원이 직접 답한 행).
 * 서로 매칭 희망은 저장하지 않고 양쪽 행의 response 가 모두 ok 인가로 판정한다.
 * 회원에게 내보내는 프로필에는 연락처(휴대폰)와 신분증·직업 증명 사진을 넣지 않는다.
 * 용도별 파일로 나눠 두고 여기서 모두 내보낸다. 밖에서는 항상 이 폴더(…/server/repository)로 import 한다.
 */

export * from "./member-view";
export * from "./deadlines";
export * from "./responses";
export * from "./admin-candidates";
export * from "./admin-history";
