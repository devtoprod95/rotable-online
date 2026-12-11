import { REQUIRED_CONSENT_KINDS } from "@/features/auth/domain/consents";
import type { SignupInput } from "@/features/auth/server/signup-validator";
import { DRINK_FREQUENCY_OPTIONS, GENDER, RELIGION_OPTIONS, type Gender } from "@/features/member/domain/member-options";
import { approveMember, createMember, replacePrefPicks } from "@/features/member/server/repository";
import { grantToMembers } from "@/features/payment/server/repository";
import { TICKET_KIND } from "@/features/payment/domain/payment";
import { adminId, planId } from "./db";

let seq = 0;

/** 가입 폼을 통과한 것과 같은 모양의 입력(사진 없음). 필요한 값만 덮어써서 쓴다. */
export function signupInput(overrides: Partial<SignupInput> = {}): SignupInput {
  seq += 1;
  const gender = overrides.gender ?? GENDER.MALE;

  return {
    phone:            `010${String(10_000_000 + seq).slice(-8)}`,
    password:         "test-password-1",
    name:             gender === GENDER.MALE ? `남자${seq}` : `여자${seq}`,
    gender,
    birthYear:        gender === GENDER.MALE ? 1994 : 1996,
    height:           gender === GENDER.MALE ? 178 : 164,
    job:              "회사원",
    region:           "서울",
    regionDetail:     "강남구",
    mbti:             "ISTJ",
    isSmoker:         false,
    drinkFrequency:   DRINK_FREQUENCY_OPTIONS[1],
    religion:         RELIGION_OPTIONS[0],
    hobbies:          ["독서"],
    educationLevel:   3,
    assetLevel:       2,
    incomeLevel:      2,
    hasCar:           false,
    ownsHome:         false,
    publicFields:     [],
    personality:      "차분하고 성실한 편이에요. 연애할 때는 솔직하게 표현해요.",
    charm:            "주말에는 운동을 하고, 요리하는 걸 좋아해요.",
    idealType:        "서로의 하루를 궁금해하는 분이면 좋겠어요.",
    prefBirthYearMin: null,
    prefBirthYearMax: null,
    prefHeightMin:    null,
    prefHeightMax:    null,
    prefRegions:      [],
    prefSmoker:       "any",
    prefDrinkMax:     null,
    prefReligions:    [],
    prefEducationMin: null,
    prefEducationMax: null,
    prefAssetMin:     null,
    prefAssetMax:     null,
    prefIncomeMin:    null,
    prefIncomeMax:    null,
    prefCarRequired:  false,
    prefHomeRequired: false,
    consents:         [...REQUIRED_CONSENT_KINDS],
    facePhotos:       [],
    stylePhotos:      [],
    idPhotos:         [],
    jobPhotos:        [],
    ...overrides,
  };
}

/** 가입만 한 회원(심사 대기). */
export async function signUp(overrides: Partial<SignupInput> = {}): Promise<number> {
  const created = await createMember(signupInput(overrides), "hash", []);
  if (created === "duplicate_phone") {
    throw new Error("테스트 회원 번호가 겹쳤어요");
  }

  return created.id;
}

/** 승인까지 마친 회원(소개받을 수 있는 상태는 아니다: 소개권 지급 전). */
export async function approvedMember(gender: Gender = GENDER.MALE): Promise<number> {
  const id = await signUp({ gender });
  await approveMember(id);

  return id;
}

/** 승인 + Basic 소개권(소개 8명) 지급까지 마친 회원. 운영진이 소개할 수 있다. */
export async function readyMember(gender: Gender = GENDER.MALE): Promise<number> {
  const id = await approvedMember(gender);
  await grantToMembers([id], { kind: TICKET_KIND.PLAN, planId: await planId() }, "테스트 지급", await adminId(), { amount: 0, method: "bank" });
  await replacePrefPicks(id, []); // 회원이 선호 조건을 0개로 저장한 상태(저장해야 소개할 수 있다)

  return id;
}

/** 매칭권 n 장을 지급한다(서로 매칭 희망이 되면 한 장씩 쓰인다). */
export async function giveMatchTickets(memberId: number, quantity = 1): Promise<void> {
  await grantToMembers([memberId], { kind: TICKET_KIND.MATCH, quantity }, "테스트 지급", await adminId(), { amount: 0, method: "bank" });
}
