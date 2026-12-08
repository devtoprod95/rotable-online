/**
 * 기능 테스트가 쓰는 DB 스키마. 개발 데이터(public_online)와 rotable(public)을 절대 건드리지 않도록 이름을 고정한다.
 * 테스트는 매번 이 스키마의 회원·주문·소개를 지우고 시작한다.
 */
export const TEST_SCHEMA = "public_online_test";
