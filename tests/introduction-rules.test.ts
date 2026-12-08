/**
 * 소개 규칙(추천 인원 · 무응답 기한 · 소개 필요 판정 · 남은 시간 표기).
 * 실행: npm test            (또는 npx vitest run tests/introduction-rules.test.ts)
 */
import { describe, expect, it } from "vitest";
import {
  INTRO_INTERVAL_HOURS,
  MAX_INTRODUCE,
  NO_REPLY_DAYS,
  RECOMMEND_MIN,
  needsIntroduction,
  noReplyDeadline,
  recommendCount,
  shortTimeLeft,
} from "@/features/introduction/domain/introduction-rules";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";

const HOUR = 3_600_000;
const at   = (iso: string): Date => new Date(iso);

describe("recommendCount (한 번에 추천하는 인원)", () => {
  it("남은 소개가 없으면 0, 최소 인원 이하이면 남은 수를 모두 추천한다", () => {
    expect(recommendCount(0)).toBe(0);
    expect(recommendCount(-3)).toBe(0);
    expect(recommendCount(1)).toBe(1);
    expect(recommendCount(RECOMMEND_MIN)).toBe(RECOMMEND_MIN);
  });

  it("그보다 많으면 남은 수의 절반(올림), 최소 3명", () => {
    expect(recommendCount(4)).toBe(3);
    expect(recommendCount(6)).toBe(3);
    expect(recommendCount(7)).toBe(4);
    expect(recommendCount(8)).toBe(4);
  });

  it("아무리 많아도 MAX_INTRODUCE 를 넘지 않는다", () => {
    expect(recommendCount(100)).toBe(MAX_INTRODUCE);
  });
});

describe("noReplyDeadline", () => {
  it("상대가 매칭 희망한 시각 + NO_REPLY_DAYS", () => {
    const chosenAt = at("2026-12-01T10:00:00+09:00");

    expect(noReplyDeadline(chosenAt).getTime() - chosenAt.getTime()).toBe(NO_REPLY_DAYS * 24 * HOUR);
  });
});

describe("needsIntroduction (소개 필요)", () => {
  const now    = at("2026-12-08T12:00:00+09:00");
  const hoursAgo = (h: number): Date => new Date(now.getTime() - h * HOUR);
  const base   = { status: MEMBER_STATUS.ACTIVE, remaining: 3, lastIntroAt: null as Date | null, picksSaved: true };

  it("승인 완료 + 남은 소개 있음 + 소개받은 적 없음 → 필요", () => {
    expect(needsIntroduction(base, now)).toBe(true);
  });

  it("마지막 소개 후 간격이 지나기 전에는 필요하지 않고, 지나면 필요하다", () => {
    expect(needsIntroduction({ ...base, lastIntroAt: hoursAgo(INTRO_INTERVAL_HOURS - 1) }, now)).toBe(false);
    expect(needsIntroduction({ ...base, lastIntroAt: hoursAgo(INTRO_INTERVAL_HOURS) }, now)).toBe(true);
  });

  it("남은 소개가 없으면 필요하지 않다", () => {
    expect(needsIntroduction({ ...base, remaining: 0 }, now)).toBe(false);
  });

  it("중요 조건을 저장하기 전에는 필요하지 않다(0개 저장도 저장)", () => {
    expect(needsIntroduction({ ...base, picksSaved: false }, now)).toBe(false);
  });

  it("승인 완료가 아니면 필요하지 않다", () => {
    expect(needsIntroduction({ ...base, status: MEMBER_STATUS.PENDING }, now)).toBe(false);
    expect(needsIntroduction({ ...base, status: MEMBER_STATUS.SUSPENDED }, now)).toBe(false);
  });
});

describe("shortTimeLeft", () => {
  const now = at("2026-12-08T12:00:00+09:00");
  const in_ = (minutes: number): Date => new Date(now.getTime() + minutes * 60_000);

  it("지났거나 바로 지금이면 '곧'", () => {
    expect(shortTimeLeft(in_(0), now)).toBe("곧");
    expect(shortTimeLeft(in_(-30), now)).toBe("곧");
  });

  it("분 · 시간 · 일+시간으로 짧게 보여 준다", () => {
    expect(shortTimeLeft(in_(40), now)).toBe("40분");
    expect(shortTimeLeft(in_(5 * 60), now)).toBe("5시간");
    expect(shortTimeLeft(in_(29 * 60), now)).toBe("1일 5시간");
  });
});
