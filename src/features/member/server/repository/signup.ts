import "server-only";
import { PREF_PICK_LIMIT, type MemberStatus, type PhotoKind } from "@/features/member/domain/member-options";
import { CONSENT_VERSION } from "@/features/auth/domain/consents";
import { isUniqueViolation, prisma } from "@/shared/server/prisma";
import type { ReapplyInput, SignupInput } from "@/features/auth/server/signup-validator";

/** 가입·재심사 등록·개발용 더미 회원. */

export interface PhotoToSave {
  kind:      PhotoKind;
  sortOrder: number;
  fileKey:   string;
  mime:      string;
  sizeBytes: number;
}

/** 프로필·선호 조건 입력(사진 파일 제외). */
export type ProfileInput = Omit<ReapplyInput, "facePhotos" | "stylePhotos" | "idPhotos" | "jobPhotos">;

/** 프로필·선호 조건 컬럼 값. 가입(create)과 승인 거절 뒤 재등록(update)이 같은 매핑을 쓴다. */
function profileData(input: ProfileInput) {
  return {
    name:           input.name,
    gender:         input.gender,
    birthYear:      input.birthYear,
    height:         input.height,
    job:            input.job,
    region:         input.region,
    regionDetail:   input.regionDetail,
    mbti:           input.mbti,
    isSmoker:       input.isSmoker,
    drinkFrequency: input.drinkFrequency,
    religion:       input.religion,
    hobbies:        input.hobbies,
    educationLevel: input.educationLevel,
    assetLevel:     input.assetLevel,
    incomeLevel:    input.incomeLevel,
    hasCar:         input.hasCar,
    ownsHome:       input.ownsHome,
    publicFields:   input.publicFields,
    personality:    input.personality,
    charm:          input.charm,
    idealType:      input.idealType,

    prefRegions:      input.prefRegions,
    prefSmoker:       input.prefSmoker,
    prefReligions:    input.prefReligions,
    prefCarRequired:  input.prefCarRequired,
    prefHomeRequired: input.prefHomeRequired,

    // 입력하지 않은 선호 조건(null)은 undefined 로 넘겨 컬럼을 빼고, DB 의 DEFAULT(= 제한 없음)가 들어가게 한다.
    // 기본값의 원본은 DB 한 곳이다. 코드에 같은 숫자를 복사하지 않는다.
    prefBirthYearMin: input.prefBirthYearMin ?? undefined,
    prefBirthYearMax: input.prefBirthYearMax ?? undefined,
    prefHeightMin:    input.prefHeightMin ?? undefined,
    prefHeightMax:    input.prefHeightMax ?? undefined,
    prefDrinkMax:     input.prefDrinkMax ?? undefined,
    prefEducationMin: input.prefEducationMin ?? undefined,
    prefEducationMax: input.prefEducationMax ?? undefined,
    prefAssetMin:     input.prefAssetMin ?? undefined,
    prefAssetMax:     input.prefAssetMax ?? undefined,
    prefIncomeMin:    input.prefIncomeMin ?? undefined,
    prefIncomeMax:    input.prefIncomeMax ?? undefined,
  };
}

/** 가입: 계정 + 프로필 + 동의 + 사진을 한 트랜잭션(중첩 create)으로 저장한다. 번호가 이미 있으면 "duplicate_phone". */
export async function createMember(
  input:        SignupInput,
  passwordHash: string,
  photos:       PhotoToSave[],
  visitId:      bigint | null = null, // 가입 직전 홈 접속 기록(유입 경로). 없으면 NULL
): Promise<{ id: number } | "duplicate_phone"> {
  try {
    const account = await prisma.memberAccount.create({
      data: {
        phone: input.phone,
        passwordHash,
        signupVisitId: visitId,
        profile: { create: profileData(input) },
        consents: { create: input.consents.map((kind) => ({ kind, version: CONSENT_VERSION })) },
        photos:   { create: photos },
      },
      select: { id: true },
    });

    return { id: Number(account.id) };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return "duplicate_phone";
    }

    throw error;
  }
}

/**
 * 승인 완료 더미 회원이 함께 받는 데이터: 가진 선호 조건 개수(기본 개수보다 많으면 선호 조건 추가 결제 payment_purchases kind=pick 으로 만든다), 결제 1건과 그 결제에서 나온 소개권 1장, 고른 중요 선호 조건.
 */
export interface DummyActiveData {
  prefPickLimit: number;
  plan:          { id: number; profileCount: number };
  amount:        number;
  picks:         string[];
}

/**
 * 로컬 개발용 더미 회원 한 명을 원하는 상태로 만든다(사진은 있으면 함께 저장). 번호가 이미 있으면 "duplicate_phone".
 * 상태별로 승인·거절 기록 컬럼도 실제 승인·거절 때와 같게 채운다. 운영에서는 호출하지 않는다(API 가 막는다).
 * 승인 완료(active)는 active 인자로 받은 소개권 주문(결제 완료)과 선호 선택까지 한 번에 만들어, 가입부터 선호 선택까지 마친 회원과 같은 상태가 된다.
 */
export async function insertDummyMember(
  phone:        string,
  passwordHash: string,
  status:       MemberStatus,
  profile:      ProfileInput,
  active:       DummyActiveData | null,
  photos:       PhotoToSave[],
  score:        number,
): Promise<"ok" | "duplicate_phone" | "duplicate_photo"> {
  const now = new Date();

  try {
    // 회원·결제·이용권을 한 트랜잭션으로 만들어, 중간에 실패하면 반쯤 만든 더미가 남지 않게 한다.
    await prisma.$transaction(async (tx) => {
      const created = await tx.memberAccount.create({
        data: {
          phone,
          passwordHash,
          status,
          prefPicksSavedAt: active ? now : undefined, // 더미 승인 회원은 선호 조건을 저장한 상태로 만든다
          approvedAt:    status === "active" || status === "suspended" ? now : undefined,
          rejectReason:  status === "rejected" ? "더미 데이터: 얼굴이 잘 보이는 사진으로 다시 올려 주세요." : undefined,
          rejectedAt:    status === "rejected" ? now : undefined,
          profile:       { create: profileData(profile) },
          photos:        { create: photos },
          scoreEntries:  { create: { points: score, reason: "더미 데이터: 랜덤 점수" } }, // 합계(match_score)는 DB 트리거가 같이 더한다
          ...(active === null
            ? {}
            : {
                prefPicks: { create: active.picks.map((prefKey) => ({ prefKey })) },
              }),
        },
        select: { id: true },
      });

      // 승인 완료 더미는 실제 지급과 같게 결제(payment_purchases) 한 건과 그 결제에서 나온 소개권(payment_tickets) 한 장을 만든다.
      // 기본 개수보다 선호 조건을 더 가진 더미는 선호 조건 추가 결제(0원·계좌이체)도 만든다. 보유 개수는 결제에서 계산한다.
      if (active !== null) {
        await tx.paymentPurchase.create({
          data: {
            memberId: created.id,
            kind:     "plan",
            reason:   "더미 데이터",
            amount:   active.amount,
            tickets:  { create: { memberId: created.id, kind: "plan", planId: active.plan.id, profileCount: active.plan.profileCount, status: "confirmed", confirmedAt: now } },
          },
        });
        if (active.prefPickLimit > PREF_PICK_LIMIT.DEFAULT) {
          await tx.paymentPurchase.create({ data: { memberId: created.id, kind: "pick", quantity: active.prefPickLimit - PREF_PICK_LIMIT.DEFAULT, reason: "더미 데이터" } });
        }
      }
    });

    return "ok";
  } catch (error) {
    // 어느 값이 겹쳤는지 구분한다: 사진 위치(member_photos.file_key UNIQUE)인지 휴대폰 번호인지.
    if (isUniqueViolation(error)) {
      return /file_key/.test(`${JSON.stringify((error as { meta?: unknown }).meta ?? {})} ${(error as Error).message}`) ? "duplicate_photo" : "duplicate_phone";
    }

    throw error;
  }
}

/**
 * 승인 거절된 회원의 재등록: 프로필·선호 조건을 새로 등록하고, 기존 사진 기록을 모두 지우고 새 사진으로 바꾸며,
 * 심사 대기로 돌려 보낸다. 한 트랜잭션이다. 지운 사진의 파일 키를 돌려주면 호출한 쪽이 저장소에서 파일을 지운다.
 * 거절 상태가 아니면 "not_rejected".
 */
export async function reapplyWithRegistration(
  memberId: number,
  input:    ReapplyInput,
  photos:   PhotoToSave[],
  message:  string,
): Promise<{ oldFileKeys: string[] } | "not_rejected"> {
  return prisma.$transaction(async (tx) => {
    const moved = await tx.memberAccount.updateMany({
      where: { id: memberId, status: "rejected" },
      data:  { status: "pending", reapplyMessage: message, reappliedAt: new Date() },
    });
    if (moved.count === 0) {
      return "not_rejected" as const;
    }

    const old = await tx.memberPhoto.findMany({ where: { memberId }, select: { fileKey: true } });
    await tx.memberPhoto.deleteMany({ where: { memberId } });
    await tx.memberPhoto.createMany({ data: photos.map((photo) => ({ memberId, ...photo })) });
    // 프로필은 지우고 새로 만든다. 선호 조건에서 "제한 없음"으로 바꾼 항목은 컬럼을 빼서 DB 기본값이 들어가야 하는데,
    // update 는 값을 빼면 예전 값이 남기 때문이다. (기본값의 원본은 DB 한 곳)
    await tx.memberProfile.delete({ where: { memberId } });
    await tx.memberProfile.create({ data: { memberId, ...profileData(input) } });

    return { oldFileKeys: old.map((o) => o.fileKey) };
  });
}
