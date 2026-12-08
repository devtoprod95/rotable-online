/**
 * 모든 기능 테스트가 같이 쓰는 대역(mock). 실제 업무 코드는 그대로 실행하고, 테스트에서 쓸 수 없는 바깥 부분만 대신한다.
 * - guardMember: 회원 API 의 로그인 확인(쿠키 세션). 테스트는 loginAs(회원 번호)로 로그인한 것처럼 만든다.
 * - 알림·실시간: 푸시·SSE 는 보내지 않는다.
 * - getRecommendSettings: Next 의 "use cache" 는 Next 서버 밖에서 쓸 수 없어, 기본 추천 설정(매칭 희망 점수 1점)을 돌려준다.
 */
import { vi } from "vitest";

vi.mock("@/features/auth/server/member-api", () => ({ guardMember: vi.fn() }));
vi.mock("@/features/payment/server/grant-notify", () => ({ notifyAppliedTickets: vi.fn(), notifyGrantResult: vi.fn() }));
vi.mock("@/features/push/server/push", () => ({ pushAfterResponse: vi.fn(), sendPushToMember: vi.fn(), sendPushToAdmins: vi.fn() }));
vi.mock("@/features/system/server/realtime", () => ({ publishToMember: vi.fn(), publishToAdmins: vi.fn() }));
vi.mock("@/features/introduction/server/recommend-settings", () => ({
  RECOMMEND_SETTINGS_TAG: "recommend-settings",
  getRecommendSettings:   vi.fn(async () => ({ sortKeys: [], recentActiveDays: 7, chosenPoints: 1, updatedAt: new Date(), adminName: null })),
}));
