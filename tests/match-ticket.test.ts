/**
 * 매칭권 규칙(기한·보이는 기간·묶임·진행 문구). 틀리면 회원이 부당하게 정지되거나 연락처가 일찍 사라진다.
 * 실행: npm test            (또는 npx vitest run tests/match-ticket.test.ts)
 */
import { describe, expect, it } from "vitest";
import {
  MATCH_TICKET_DEADLINE_DAYS,
  MATCH_TICKET_HOLD,
  MUTUAL_VISIBLE_DAYS,
  holdOf,
  isMutualVisible,
  matchTicketDeadline,
  mutualProgressText,
  mutualVisibleUntil,
} from "@/features/payment/domain/match-ticket";
import { TICKET_STATUS } from "@/features/payment/domain/payment";

const DAY = 86_400_000;
const at  = (iso: string): Date => new Date(iso);

describe("matchTicketDeadline", () => {
  it("서로 매칭 희망이 된 시각 + 기한 일수", () => {
    const mutualAt = at("2026-12-01T10:00:00+09:00");

    expect(matchTicketDeadline(mutualAt).getTime() - mutualAt.getTime()).toBe(MATCH_TICKET_DEADLINE_DAYS * DAY);
  });

  it("원래 시각 객체를 바꾸지 않는다", () => {
    const mutualAt = at("2026-12-01T10:00:00+09:00");
    const before   = mutualAt.getTime();

    matchTicketDeadline(mutualAt);

    expect(mutualAt.getTime()).toBe(before);
  });
});

describe("연락처 공개 뒤 보이는 기간", () => {
  const revealed = at("2026-12-01T10:00:00+09:00");

  it("끝나는 시각 = 공개 시각 + MUTUAL_VISIBLE_DAYS", () => {
    expect(mutualVisibleUntil(revealed).getTime() - revealed.getTime()).toBe(MUTUAL_VISIBLE_DAYS * DAY);
  });

  it("기간 안에는 보이고, 정확히 끝나는 시각부터 숨긴다", () => {
    const until = mutualVisibleUntil(revealed);

    expect(isMutualVisible(revealed, new Date(until.getTime() - 1))).toBe(true);
    expect(isMutualVisible(revealed, until)).toBe(false);
  });

  it("아직 공개 전(null)이면 항상 보인다", () => {
    expect(isMutualVisible(null, at("2030-01-01T00:00:00+09:00"))).toBe(true);
  });
});

describe("holdOf (매칭권 미구매 묶임)", () => {
  it("매칭권 주문이 없으면 묶인다", () => {
    expect(holdOf(null)).toBe(MATCH_TICKET_HOLD.UNPAID);
  });

  it("결제 확인·환불된 주문이 있으면 묶이지 않는다(산 적이 있다)", () => {
    expect(holdOf(TICKET_STATUS.CONFIRMED)).toBeNull();
    expect(holdOf(TICKET_STATUS.REFUNDED)).toBeNull();
  });
});

describe("mutualProgressText", () => {
  it("돌려받았으면 가장 먼저 그 사실을 알린다", () => {
    expect(mutualProgressText(TICKET_STATUS.CONFIRMED, false, true)).toBe("매칭권 돌려받음");
    expect(mutualProgressText(null, false, true)).toBe("매칭권 돌려받음");
  });

  it("내 매칭권이 없으면 미구매", () => {
    expect(mutualProgressText(null, false)).toBe("매칭권 미구매");
  });

  it("나는 샀고 상대는 아직이면 상대 결제를 기다린다", () => {
    expect(mutualProgressText(TICKET_STATUS.CONFIRMED, false)).toBe("상대의 결제를 기다리는 중");
  });

  it("둘 다 샀으면 연락처 공개됨", () => {
    expect(mutualProgressText(TICKET_STATUS.CONFIRMED, true)).toBe("연락처 공개됨");
  });

  it("환불된 주문은 환불 완료로 보인다", () => {
    expect(mutualProgressText(TICKET_STATUS.REFUNDED, true)).toBe("매칭권 환불 완료");
  });
});
