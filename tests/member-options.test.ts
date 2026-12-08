/**
 * 가입 조건(나이·키)과 선호 슬라이더 범위. 해가 바뀌면 가입 가능한 출생연도가 바뀌므로 해마다 계산이 맞는지 확인한다.
 * 실행: npm test            (또는 npx vitest run tests/member-options.test.ts)
 */
import { describe, expect, it } from "vitest";
import { GENDER, JOIN_AGE, JOIN_MIN_HEIGHT, LIMITS, fitSliderRange, joinAgeText, joinBirthYearText, joinBirthYears, prefSliderRanges } from "@/features/member/domain/member-options";

describe("가입 가능한 출생연도", () => {
  it("올해 - 최대 나이 ~ 올해 - 최소 나이", () => {
    expect(joinBirthYears(GENDER.MALE, 2026)).toEqual({ from: 2026 - JOIN_AGE.M.max, to: 2026 - JOIN_AGE.M.min });
    expect(joinBirthYears(GENDER.FEMALE, 2026)).toEqual({ from: 2026 - JOIN_AGE.F.max, to: 2026 - JOIN_AGE.F.min });
  });

  it("2026년 기준: 남자 1983~2002, 여자 1985~2004 (소스의 주석과 같아야 한다)", () => {
    expect(joinBirthYearText(GENDER.MALE, 2026)).toBe("1983~2002년생");
    expect(joinBirthYearText(GENDER.FEMALE, 2026)).toBe("1985~2004년생");
  });

  it("해가 바뀌면 한 해씩 밀린다", () => {
    expect(joinBirthYearText(GENDER.MALE, 2027)).toBe("1984~2003년생");
  });

  it("나이 문구", () => {
    expect(joinAgeText(GENDER.MALE)).toBe(`${JOIN_AGE.M.min}~${JOIN_AGE.M.max}세`);
  });
});

describe("prefSliderRanges (선호 슬라이더 범위)", () => {
  it("남자 회원이 보는 상대는 여자의 가입 조건 범위", () => {
    const { age, height } = prefSliderRanges(GENDER.MALE);

    expect(age).toEqual([JOIN_AGE.F.min, JOIN_AGE.F.max]);
    expect(height[0]).toBe(LIMITS.PREF_HEIGHT_MIN); // 여자는 최소 키 제한이 없다
  });

  it("여자 회원이 보는 상대는 남자의 가입 조건 범위(최소 키 포함)", () => {
    const { age, height } = prefSliderRanges(GENDER.FEMALE);

    expect(age).toEqual([JOIN_AGE.M.min, JOIN_AGE.M.max]);
    expect(height[0]).toBe(Math.max(LIMITS.PREF_HEIGHT_MIN, JOIN_MIN_HEIGHT.M ?? 0));
  });

  it("성별을 모르면 기본 범위", () => {
    const { age, height } = prefSliderRanges(null);

    expect(age).toEqual([LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX]);
    expect(height).toEqual([LIMITS.PREF_HEIGHT_MIN, LIMITS.PREF_HEIGHT_MAX]);
  });
});

describe("fitSliderRange", () => {
  it("범위 밖의 값은 새 범위 안으로 맞춘다", () => {
    expect(fitSliderRange([20, 50], [24, 43])).toEqual([24, 43]);
    expect(fitSliderRange([30, 50], [24, 43])).toEqual([30, 43]);
  });

  it("이전 범위 전체(제한 없음)였으면 새 범위 전체로 둔다", () => {
    expect(fitSliderRange([19, 60], [24, 43], [19, 60])).toEqual([24, 43]);
  });
});
