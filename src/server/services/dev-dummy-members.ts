import "server-only";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  GENDER,
  HOBBY_OPTIONS,
  INCOME_OPTIONS,
  MBTI_OPTIONS,
  MEMBER_STATUS,
  PREF_PICK_LIMIT,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  type Gender,
  type MemberStatus,
} from "@/domain/member-options";
import { DUMMY_PASSWORD } from "@/domain/dev-dummy";
import { activePrefItems, requiredPickCount } from "@/domain/pref-items";
import { hashPassword } from "@/server/password";
import { insertDummyMember, type DummyActiveData, type ProfileInput } from "@/server/repositories/member";
import { findPlan, getPaymentSettings, type PlanRow } from "@/server/repositories/payment";

/**
 * 로컬 개발용 더미 회원 만들기(관리자 회원 관리의 "더미 회원 추가"). 운영(NODE_ENV=production)에서는 쓰지 않는다.
 * 비밀번호는 모두 DUMMY_PASSWORD 이고, 번호는 0109 로 시작하는 임의 번호라 고정 테스트 계정(01025466499)과 겹치지 않는다. 사진은 만들지 않는다.
 * 승인 완료 더미는 기능을 바로 써 볼 수 있게 고른 이용권의 주문(결제 완료)과 선호 선택까지 만든다. 소개 수는 그 이용권의 소개 수다.
 * 선호 조건 수는 실제와 같게 기본 개수(승인 때 정함)와 이용권과 함께 산 추가 개수로 받고, 합이 PREF_PICK_LIMIT.MAX 를 넘지 않는다.
 */
export const DUMMY_COUNT_MAX = 50;

/** 상태 선택: 한 가지 상태로 통일한다. 섞어서 만들지 않는다(상태마다 필요한 데이터가 다르다). */
export type DummyStatusChoice = MemberStatus;

/** 승인 완료 더미의 이용권·선호 조건 수. */
export interface DummyActiveOptions {
  planId:     number;
  basePicks:  number; // 선호 조건 기본 개수(승인 때 정하는 값)
  extraPicks: number; // 이용권과 함께 산 추가 개수
}

/** 성별 선택: 한 가지 성별로 통일한다. */
export type DummyGenderChoice = Gender;

const SURNAMES     = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권"];
const MALE_NAMES   = ["민준", "서준", "도윤", "하준", "지호", "준우", "현우", "지훈", "도현", "시우"];
const FEMALE_NAMES = ["서연", "지우", "하윤", "수아", "지민", "채원", "서현", "예은", "다은", "소율"];
const DETAILS      = ["강남구", "마포구", "송파구", "성동구", "분당구", "수지구", "연수구", "해운대구", "중구", "서구"];
const JOBS         = ["개발자", "간호사", "교사", "디자이너", "회계사", "마케터", "공무원", "연구원", "약사", "엔지니어"];

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const int  = (min: number, max: number): number => min + Math.floor(Math.random() * (max - min + 1));
const some = <T,>(list: readonly T[], min: number, max: number): T[] => [...list].sort(() => Math.random() - 0.5).slice(0, int(min, max));

function dummyProfile(gender: Gender, year: number): ProfileInput {
  const birthYear = int(year - 42, year - 24);
  const ageMin    = int(24, 32);
  const lo        = (options: { level: number }[]) => int(options[0].level, options[options.length - 1].level - 1);

  return {
    name:             pick(SURNAMES) + pick(gender === GENDER.MALE ? MALE_NAMES : FEMALE_NAMES),
    gender,
    birthYear,
    height:           gender === GENDER.MALE ? int(168, 188) : int(155, 173),
    job:              pick(JOBS),
    region:           pick(REGION_OPTIONS.slice(0, 3)),
    regionDetail:     pick(DETAILS),
    mbti:             pick(MBTI_OPTIONS),
    isSmoker:         Math.random() < 0.2,
    drinkFrequency:   pick(DRINK_FREQUENCY_OPTIONS),
    religion:         pick(RELIGION_OPTIONS),
    hobbies:          some(HOBBY_OPTIONS, 1, 5),
    educationLevel:   int(EDUCATION_OPTIONS[0].level, EDUCATION_OPTIONS[EDUCATION_OPTIONS.length - 1].level),
    assetLevel:       int(ASSET_OPTIONS[0].level, ASSET_OPTIONS[ASSET_OPTIONS.length - 1].level),
    incomeLevel:      int(INCOME_OPTIONS[0].level, INCOME_OPTIONS[INCOME_OPTIONS.length - 1].level),
    hasCar:           Math.random() < 0.5,
    ownsHome:         Math.random() < 0.3,
    intro:            "더미 회원입니다. 평일엔 일하고 주말엔 카페를 찾아다니거나 산책하는 걸 좋아해요. 편안하게 대화할 수 있는 분을 만나고 싶어요.",
    idealType:        "대화가 잘 통하고 서로 배려하는, 따뜻한 분이면 좋겠어요.",
    prefBirthYearMin: birthYear - 8,
    prefBirthYearMax: birthYear + 8,
    prefHeightMin:    null,
    prefHeightMax:    null,
    prefRegions:      some(REGION_OPTIONS.slice(0, 3), 0, 2),
    prefSmoker:       Math.random() < 0.5 ? "any" : "non_smoker",
    prefDrinkMax:     null,
    prefReligions:    [],
    prefEducationMin: lo(EDUCATION_OPTIONS),
    prefEducationMax: null,
    prefAssetMin:     lo(ASSET_OPTIONS),
    prefAssetMax:     null,
    prefIncomeMin:    lo(INCOME_OPTIONS),
    prefIncomeMax:    null,
    prefCarRequired:  false,
    prefHomeRequired: false,
  };
}

/**
 * 승인 완료 더미의 이용권 주문·선호 선택. 고를 수 있는 수(기본 + 추가, 최대 MAX)와 후보 수 중 작은 쪽만큼 후보 중에서 고른다.
 * 금액은 실제 주문과 같게 이용권 가격 + 선호 조건 추가 가격 × 추가 개수다.
 */
function dummyActiveData(plan: PlanRow, options: DummyActiveOptions, prefPickPrice: number, profile: ProfileInput, year: number): DummyActiveData {
  const items = activePrefItems(profile, year);
  const limit = Math.min(PREF_PICK_LIMIT.MAX, options.basePicks + options.extraPicks);
  const count = requiredPickCount(limit, items.length);
  const picks = some(items.map((item) => item.key), count, count);

  return {
    prefPickLimit: options.basePicks,
    plan:          { id: plan.id, profileCount: plan.profileCount },
    pickCount:     options.extraPicks,
    amount:        plan.price + prefPickPrice * options.extraPicks,
    picks,
  };
}

/** 더미 회원을 count 명 만든다. 만든 인원을 돌려준다. */
export async function createDummyMembers(
  count:         number,
  statusChoice:  DummyStatusChoice,
  genderChoice:  DummyGenderChoice,
  activeOptions: DummyActiveOptions,
): Promise<number> {
  const passwordHash = await hashPassword(DUMMY_PASSWORD);
  const year         = new Date().getFullYear();
  const isActive     = statusChoice === MEMBER_STATUS.ACTIVE;
  const plan         = isActive ? await findPlan(activeOptions.planId) : null;
  const pickPrice    = isActive ? (await getPaymentSettings()).prefPickPrice : 0;
  let created        = 0;

  if (isActive && plan === null) {
    throw new Error("선택한 이용권을 찾을 수 없어요.");
  }

  for (let i = 0; i < count; i++) {
    const profile = dummyProfile(genderChoice, year);
    const active  = plan === null ? null : dummyActiveData(plan, activeOptions, pickPrice, profile, year);

    // 임의 번호가 이미 있으면 다른 번호로 몇 번 더 시도한다.
    for (let attempt = 0; attempt < 5; attempt++) {
      const phone = `0109${String(int(0, 9_999_999)).padStart(7, "0")}`;
      if ((await insertDummyMember(phone, passwordHash, statusChoice, profile, active)) === "ok") {
        created++;

        break;
      }
    }
  }

  return created;
}
