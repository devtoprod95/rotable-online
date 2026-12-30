/**
 * 소개 추천 규칙. 단일 저장소. (설명: docs/product/introduction-logic.md)
 * - 소개의 1원칙: 받는 회원이 선호 조건(member_pref_picks)으로 고른 항목을 상대가 모두 충족해야 한다.
 * - 후보 순서는 매칭 가능성이 높은 순(makeCandidateComparer). 기준과 순서는 관리자 추천 설정(match_settings)에서 정한다.
 * 클라이언트에서도 쓰므로 서버 전용 코드를 넣지 않는다.
 */
import { DRINK_FREQUENCY_OPTIONS, MEMBER_STATUS, PREF_SMOKER } from "@/features/member/domain/member-options";
import type { MemberProfileForm } from "@/features/member/domain/member-profile-form";
import type { PrefKey } from "@/features/member/domain/pref-items";
import type { RecommendSortKey } from "@/features/introduction/domain/recommend-settings";
import { INTRO_RESPONSE, INTRO_RETURN } from "@/features/payment/domain/payment";
import { MATCH_TAB_PATH } from "@/features/introduction/domain/match-tabs";

/** 한 번에 추천하는 최소 인원. 남은 소개 수가 이 수 이하이면 남은 수를 모두 추천한다. */
export const RECOMMEND_MIN = 3;

/** 한 번에 소개할 수 있는 최대 인원(추천 인원의 상한이자 운영진이 고를 수 있는 상한). */
export const MAX_INTRODUCE = 5;

/** 추천 인원: 남은 소개 수의 절반(올림). 최소 3명, 남은 수가 3 이하이면 전부. 최대 MAX_INTRODUCE 명. */
export function recommendCount(remaining: number): number {
  if (remaining <= RECOMMEND_MIN) {
    return Math.max(remaining, 0);
  }

  return Math.min(MAX_INTRODUCE, Math.max(RECOMMEND_MIN, Math.ceil(remaining / 2)));
}

/**
 * 매칭 희망에 답이 없으면 자동 패스하고 보낸 쪽의 소개를 반환한다. 받은 소개만 있었으면 해당 소개를 정리한다.
 * 무응답 정지 ON일 때만 정지한다. 회원별 면제, 매칭권 미구매로 답할 수 없는 회원은 정지하지 않는다.
 */
export const NO_REPLY_DAYS = 2;

/** 무응답으로 정지할 때 남기는 사유(member_accounts.suspend_reason). */
export const SUSPEND_REASON_NO_REPLY = `매칭 희망을 받고 ${NO_REPLY_DAYS}일 동안 응답하지 않아 이용이 정지되었어요.`;

/**
 * 선호 조건 저장 기한. 승인 완료 회원이 소개권 결제가 확인된 뒤(승인·결제 중 늦은 쪽부터) PREF_SAVE_DAYS 일 안에 선호 조건을 저장하지 않으면
 * 예약 작업(suspend-pref-unsaved)이 정지한다. 정지는 운영진이 복구하면 풀리고, 복구한 시각부터 다시 센다(approvedAt 을 복구 시각으로 갱신).
 */
export const PREF_SAVE_DAYS = 5;

export const SUSPEND_REASON_PREF_UNSAVED = `소개권을 받은 뒤 ${PREF_SAVE_DAYS}일 동안 선호 조건을 저장하지 않아 이용이 정지되었어요.`;

/** 매칭 희망을 받은 쪽이 답해야 하는 기한(상대가 매칭 희망한 시각 + NO_REPLY_DAYS 일). */
export const noReplyDeadline = (chosenAt: Date): Date => new Date(chosenAt.getTime() + NO_REPLY_DAYS * 86_400_000);

/**
 * 매칭 탭 목록 순서(네 탭 공통, 이 비교 한 곳에서 정한다): 하지 않으면 정지되는 항목(deadline 이 있음)을 기한이 가까운 순으로 먼저 두고,
 * 나머지는 최근(at 이 늦은) 순으로 둔다. at 이 없으면 맨 뒤.
 */
export function compareByUrgency(a: { deadline: Date | null; at: Date | null }, b: { deadline: Date | null; at: Date | null }): number {
  if (a.deadline !== null && b.deadline !== null) {
    return a.deadline.getTime() - b.deadline.getTime();
  }

  if (a.deadline !== null || b.deadline !== null) {
    return a.deadline !== null ? -1 : 1;
  }

  return (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0);
}

/**
 * "내가 선택한 분"에 보여 주는 기간: 내가 매칭 희망을 보낸 시각부터 NO_REPLY_DAYS 일. 상대의 답(패스·답 대기)과 관계없이 같다.
 * 그 안에 답이 없으면 무응답으로 소개 수를 돌려주므로(expire-no-reply) 같은 기간을 쓴다. 지나면 목록에서만 숨긴다(데이터·이력은 그대로).
 */
export const mineVisibleSince = (now: Date = new Date()): Date => new Date(now.getTime() - NO_REPLY_DAYS * 86_400_000);

/** 내가 선택한 분 탭의 보여 주는 기간 안내. */
export const MINE_VISIBLE_NOTICE = `매칭 희망을 보낸 뒤 ${NO_REPLY_DAYS}일 동안만 보여요.`;

/** 정지 예정 원인(getSuspensionDeadline). 무엇을 하지 않으면 정지되는지와 그 일을 하는 화면. 홈·내 정보가 같이 쓴다. */
export type SuspensionCause = "match_unpaid" | "no_reply_chosen" | "no_reply_received";

export const SUSPENSION_INFO: Record<SuspensionCause, { text: string; short: string; href: string; action: string }> = {
  match_unpaid:      { text: "매칭권을 구매하지 않으면 정지돼요.",         short: "매칭권 미구매",         href: MATCH_TAB_PATH.MUTUAL,   action: "매칭권 구매하러 가기" },
  no_reply_chosen:   { text: "나를 선택한 분에게 답하지 않으면 정지돼요.", short: "나를 선택한 분 무응답", href: MATCH_TAB_PATH.CHOSEN,   action: "나를 선택한 분에게 답하기" },
  no_reply_received: { text: "받은 소개에 답하지 않으면 정지돼요.",       short: "받은 소개 무응답",     href: MATCH_TAB_PATH.RECEIVED, action: "받은 소개에 답하기" },
};

/** 남은 시간을 짧게(관리자 목록용). 예: 1일 5시간, 3시간, 40분. 지났으면 "곧". */
export function shortTimeLeft(at: Date, now: Date = new Date()): string {
  const minutes = Math.floor((at.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) {
    return "곧";
  }

  const days  = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);

  return days > 0 ? `${days}일 ${hours}시간` : hours > 0 ? `${hours}시간` : `${minutes}분`;
}

/** 관리자 표시용. 답변 전용 행은 소개를 차감하지 않아 반대편 매칭 희망 행에만 반환 사유가 남는다. */
type PassRecord = { response: string; returnedReason: string };

export function isAutoPass(row: PassRecord | undefined, reverse?: PassRecord): boolean {
  return row?.response === INTRO_RESPONSE.PASS && (
    row.returnedReason === INTRO_RETURN.NO_REPLY ||
    (reverse?.response === INTRO_RESPONSE.OK && reverse.returnedReason === INTRO_RETURN.NO_REPLY)
  );
}

/** 응답 기한은 같고, 기한이 지났을 때의 안내만 자동 정지 면제 여부에 따라 달라진다. */
export function replyDeadlineNotice(cause: "no_reply_chosen" | "no_reply_received", exempt: boolean): string {
  const start = cause === "no_reply_chosen" ? "매칭 희망을 받고" : "소개를 받고";

  return exempt
    ? `${start} ${NO_REPLY_DAYS}일 안에 매칭 희망이나 패스를 선택해 주세요. 기한이 지나면 답할 수 없어요.`
    : `${start} ${NO_REPLY_DAYS}일 안에 매칭 희망이나 패스로 답하지 않으면 이용이 정지돼요.`;
}

export function memberDeadlineText(cause: SuspensionCause, exempt: boolean): string {
  return exempt && cause !== "match_unpaid" ? replyDeadlineNotice(cause, true) : SUSPENSION_INFO[cause].text;
}

/** 소개 간격(시간). 운영진은 회원에게 이틀에 한 번 소개한다. */
export const INTRO_INTERVAL_HOURS = 48;

/**
 * "소개 필요" 판정(회원 관리 목록의 필터·표시가 같이 쓴다): 승인 완료 회원이고, 남은 소개 수가 있고, 선호 조건을 저장했고(0개도 저장),
 * 소개받은 적이 없거나 마지막 소개로부터 INTRO_INTERVAL_HOURS 가 지났다.
 */
export function needsIntroduction(member: { status: string; remaining: number; lastIntroAt: Date | null; picksSaved: boolean }, now: Date): boolean {
  return member.status === MEMBER_STATUS.ACTIVE
    && member.remaining > 0
    && member.picksSaved
    && (member.lastIntroAt === null || now.getTime() - member.lastIntroAt.getTime() >= INTRO_INTERVAL_HOURS * 3_600_000);
}

/** "소개 필요" 가 무엇인지 설명하는 문구(목록의 필터·배지에서 마우스를 올리면 보여 준다). needsIntroduction 과 같은 조건이다. */
export const INTRO_NEEDED_HINT = `승인 완료 회원이고, 남은 소개 수가 1 이상이며, 선호 조건을 저장했고(0개 저장도 포함), 소개받은 적이 없거나 마지막 소개 후 ${INTRO_INTERVAL_HOURS / 24}일(${INTRO_INTERVAL_HOURS}시간)이 지난 회원`;

export type SeekerPrefs = Pick<
  MemberProfileForm,
  | "prefBirthYearMin" | "prefBirthYearMax" | "prefHeightMin" | "prefHeightMax" | "prefRegions" | "prefSmoker" | "prefDrinkMax" | "prefReligions"
  | "prefEducationMin" | "prefEducationMax" | "prefAssetMin" | "prefAssetMax" | "prefIncomeMin" | "prefIncomeMax" | "prefCarRequired" | "prefHomeRequired"
>;

export type TargetTraits = Pick<
  MemberProfileForm,
  "birthYear" | "height" | "region" | "isSmoker" | "drinkFrequency" | "religion" | "educationLevel" | "assetLevel" | "incomeLevel" | "hasCar" | "ownsHome"
>;

const within = (value: number, min: number, max: number): boolean => value >= min && value <= max;

const drinkRank = (value: string): number => DRINK_FREQUENCY_OPTIONS.indexOf(value as (typeof DRINK_FREQUENCY_OPTIONS)[number]);

/** 항목별 충족 판정. 판정 규칙은 src/features/member/domain/member-options.ts 의 선호 조건 주석과 같다. */
const PREF_CHECKS: Record<PrefKey, (p: SeekerPrefs, t: TargetTraits) => boolean> = {
  age:       (p, t) => within(t.birthYear, p.prefBirthYearMin, p.prefBirthYearMax),
  region:    (p, t) => p.prefRegions.length === 0 || p.prefRegions.includes(t.region),
  height:    (p, t) => within(t.height, p.prefHeightMin, p.prefHeightMax),
  smoker:    (p, t) => p.prefSmoker !== PREF_SMOKER.NON_SMOKER || !t.isSmoker,
  religion:  (p, t) => p.prefReligions.length === 0 || p.prefReligions.includes(t.religion),
  education: (p, t) => within(t.educationLevel, p.prefEducationMin, p.prefEducationMax),
  income:    (p, t) => within(t.incomeLevel, p.prefIncomeMin, p.prefIncomeMax),
  drink:     (p, t) => drinkRank(t.drinkFrequency) <= drinkRank(p.prefDrinkMax),
  asset:     (p, t) => within(t.assetLevel, p.prefAssetMin, p.prefAssetMax),
  car:       (p, t) => !p.prefCarRequired || t.hasCar,
  home:      (p, t) => !p.prefHomeRequired || t.ownsHome,
};

/** 회원이 고른 선호 조건 중 상대가 충족하지 못한 항목 키. 빈 배열이면 모두 충족. 알 수 없는 키는 무시한다. */
export function unmetPicks(picks: readonly string[], prefs: SeekerPrefs, target: TargetTraits): PrefKey[] {
  return (Object.keys(PREF_CHECKS) as PrefKey[]).filter((key) => picks.includes(key) && !PREF_CHECKS[key](prefs, target));
}

/** 상대가 정한 모든 선호 조건 키. 상대가 "상관없음"으로 둔 항목은 판정에서 늘 충족이라 모두 넣어도 된다. */
const ALL_PREF_KEYS = Object.keys(PREF_CHECKS) as PrefKey[];

/** 후보 한 명의 순위 정보. 추천 목록과 다른 후보 목록이 같은 순서를 쓴다. */
export interface CandidateRank {
  id:             number;
  unmet:          PrefKey[]; // 받는 회원의 선호 조건 중 후보가 못 맞춘 것(비어 있어야 추천)
  reverseUnmet:   PrefKey[]; // 후보의 선호 조건 중 받는 회원이 못 맞춘 것(서로 맞을수록 매칭 희망 가능성이 높다)
  reverseMisses:  number;    // 후보의 모든 선호 조건 중 받는 회원이 못 맞춘 수
  recentlyActive: boolean;   // 설정한 최근 접속 기간(match_settings.recent_active_days) 안에 활동했는가
  score:          number;
  okCount:        number;
}

/** 후보의 순위 정보를 계산한다. seeker = 받는 회원, candidate = 후보(둘 다 선호 조건과 본인 정보를 가진다). */
export function rankCandidate(
  seeker: { picks: readonly string[]; prefs: SeekerPrefs; traits: TargetTraits },
  candidate: { id: number; picks: readonly string[]; prefs: SeekerPrefs; traits: TargetTraits; lastActiveAt: Date; score: number; okCount: number },
  now: Date,
  recentActiveDays: number,
): CandidateRank {
  return {
    id:             candidate.id,
    unmet:          unmetPicks(seeker.picks, seeker.prefs, candidate.traits),
    reverseUnmet:   unmetPicks(candidate.picks, candidate.prefs, seeker.traits),
    reverseMisses:  unmetPicks(ALL_PREF_KEYS, candidate.prefs, seeker.traits).length,
    recentlyActive: now.getTime() - candidate.lastActiveAt.getTime() <= recentActiveDays * 86_400_000,
    score:          candidate.score,
    okCount:        candidate.okCount,
  };
}

/** 정렬 기준별 비교(음수 = a 가 앞). 키와 이름은 recommend-settings.ts 의 RECOMMEND_SORTS. */
const SORT_COMPARE: Record<RecommendSortKey, (a: CandidateRank, b: CandidateRank) => number> = {
  reverse_picks: (a, b) => a.reverseUnmet.length - b.reverseUnmet.length,
  reverse_all:   (a, b) => a.reverseMisses - b.reverseMisses,
  recent:        (a, b) => Number(b.recentlyActive) - Number(a.recentlyActive),
  score:         (a, b) => b.score - a.score,
  ok_count:      (a, b) => b.okCount - a.okCount,
  newest:        (a, b) => b.id - a.id,
};

/**
 * 후보 정렬(매칭 가능성이 높은 순). 소개는 서로 매칭 희망이 되어야 매칭권으로 이어지므로, 받는 회원의 조건만이 아니라 상대 쪽 조건도 본다.
 * 받는 회원의 선호 조건 충족(고정, RECOMMEND_GATE)을 먼저 보고, 그다음 관리자가 정한 기준(sortKeys)을 순서대로 본다. 끝까지 같으면 최근 가입순.
 */
export function makeCandidateComparer(sortKeys: readonly RecommendSortKey[]): (a: CandidateRank, b: CandidateRank) => number {
  return (a, b) => {
    const gate = Number(a.unmet.length > 0) - Number(b.unmet.length > 0);
    if (gate !== 0) {
      return gate;
    }
    for (const key of sortKeys) {
      const diff = SORT_COMPARE[key](a, b);
      if (diff !== 0) {
        return diff;
      }
    }

    return b.id - a.id;
  };
}
