import "server-only";
import { normalizeVisibility, type VisibilityKey } from "@/features/member/domain/profile-visibility";
import type { Prisma } from "@/generated/prisma/client";
import { findPrefPickLimit, findPrefPickLimits } from "@/features/payment/server/repository";
import { getSchema, prisma } from "@/shared/server/prisma";
import type { MemberEditInput } from "@/features/member/server/member-edit";
import type { MemberProfileForm } from "@/features/member/domain/member-profile-form";
import type { ParsedPreferences } from "@/features/auth/server/signup-validator";
import type { ProfileTexts } from "@/features/member/domain/profile-text-form";

/** 공개 항목·프로필·선호 조건·선호 조건 선택. */

/** 소개 상대에게 공개한 항목(member_profiles.public_fields). 프로필이 없으면 null. */
export async function findPublicFields(memberId: number): Promise<VisibilityKey[] | null> {
  const p = await prisma.memberProfile.findUnique({ where: { memberId }, select: { publicFields: true } });

  return p === null ? null : normalizeVisibility(p.publicFields);
}

/** 공개 항목을 바꾼다(내 정보 → 프로필 공개 설정). 값 자체(학력 등)는 바꾸지 않는다. */
export async function updatePublicFields(memberId: number, fields: VisibilityKey[]): Promise<boolean> {
  const { count } = await prisma.memberProfile.updateMany({ where: { memberId }, data: { publicFields: fields } });

  return count > 0;
}

/** 회원 본인의 프로필·선호 조건(다시 등록 화면에 미리 채울 값). BigInt·Date 를 뺀 폼 값만 돌려준다. 없으면 null. */
export async function findProfileForm(memberId: number): Promise<MemberProfileForm | null> {
  const p = await prisma.memberProfile.findUnique({ where: { memberId } });
  if (p === null) {
    return null;
  }

  const { memberId: _memberId, createdAt: _createdAt, updatedAt: _updatedAt, ...form } = p; // eslint-disable-line @typescript-eslint/no-unused-vars

  return form;
}

/** 관리자가 회원의 프로필·선호 조건을 고쳐 저장한다. 회원이 없거나 승인 거절 상태면 false. */
export async function updateMemberProfile(id: number, data: MemberEditInput): Promise<boolean> {
  const { count } = await prisma.memberProfile.updateMany({ where: { memberId: id, member: { status: { not: "rejected" } } }, data });

  return count > 0;
}

// ───────────────────────── 선호 선택·내 정보 수정 ─────────────────────────

/** 회원이 가진 선호 조건 개수(기본 1 + 선호 조건 추가 지급 합계, 최대 6. 계산은 payment 저장소 findPrefPickLimit). */
export async function findPrefPickBase(memberId: number): Promise<number> {
  return findPrefPickLimit(memberId);
}

export async function findPickData(memberId: number): Promise<{ limit: number; profile: MemberProfileForm; picks: string[]; savedAt: Date | null } | null> {
  const account = await prisma.memberAccount.findUnique({ where: { id: memberId }, include: { prefPicks: true } });
  const profile = await findProfileForm(memberId);

  return account && profile ? { limit: await findPrefPickLimit(memberId), profile, picks: account.prefPicks.map((p) => p.prefKey), savedAt: account.prefPicksSavedAt } : null;
}

/** 여러 회원의 선호 선택 데이터(findPickData 와 같은 값)를 쿼리 두 번으로 읽는다. 프로필이 없는 회원은 빠진다. */
export async function findPickDataMany(memberIds: number[]): Promise<Map<number, { limit: number; profile: MemberProfileForm; picks: string[]; savedAt: Date | null }>> {
  const [accounts, limits] = await Promise.all([
    prisma.memberAccount.findMany({ where: { id: { in: memberIds } }, include: { prefPicks: true, profile: true } }),
    findPrefPickLimits(memberIds),
  ]);
  const result = new Map<number, { limit: number; profile: MemberProfileForm; picks: string[]; savedAt: Date | null }>();

  for (const account of accounts) {
    if (account.profile === null) {
      continue;
    }

    const { memberId: _memberId, createdAt: _createdAt, updatedAt: _updatedAt, ...profile } = account.profile; // eslint-disable-line @typescript-eslint/no-unused-vars
    result.set(Number(account.id), { limit: limits.get(Number(account.id)) ?? 1, profile, picks: account.prefPicks.map((p) => p.prefKey), savedAt: account.prefPicksSavedAt });
  }

  return result;
}

/** 고른 중요 선호 조건을 통째로 바꾼다. */
export async function replacePrefPicks(memberId: number, keys: string[]): Promise<void> {
  // 0개 저장도 "저장함"이라 저장 시각을 같이 남긴다(pref_picks_saved_at, 소개 필요 판정에 쓴다).
  await prisma.$transaction([
    prisma.memberPrefPick.deleteMany({ where: { memberId } }),
    prisma.memberPrefPick.createMany({ data: keys.map((prefKey) => ({ memberId, prefKey })) }),
    prisma.memberAccount.update({ where: { id: memberId }, data: { prefPicksSavedAt: new Date() } }),
  ]);
}

/** 선호 조건 컬럼 이름. "제한 없음"(null)은 값을 지우는 대신 DB 기본값으로 되돌릴 때 이 이름을 쓴다. */
const PREF_COLUMNS = {
  prefBirthYearMin: "pref_birth_year_min",
  prefBirthYearMax: "pref_birth_year_max",
  prefHeightMin:    "pref_height_min",
  prefHeightMax:    "pref_height_max",
  prefDrinkMax:     "pref_drink_max",
  prefEducationMin: "pref_education_min",
  prefEducationMax: "pref_education_max",
  prefAssetMin:     "pref_asset_min",
  prefAssetMax:     "pref_asset_max",
  prefIncomeMin:    "pref_income_min",
  prefIncomeMax:    "pref_income_max",
} as const;

/** 회원이 소개 세 문항(성격 및 연애관 · 매력포인트 · 만나고 싶은 분)만 고친다. 다른 프로필 값은 건드리지 않는다. */
export async function updateProfileTexts(memberId: number, texts: ProfileTexts): Promise<void> {
  await prisma.memberProfile.update({ where: { memberId }, data: { personality: texts.personality, charm: texts.charm, idealType: texts.idealType } });
}

/**
 * 회원이 내 정보에서 선호 조건을 고친다. "제한 없음"으로 바꾼 항목은 DB 기본값(DEFAULT)으로 되돌린다(기본값 원본은 DB 한 곳).
 * 이미 고른 선호 조건(member_pref_picks)은 항목 키만 저장하므로 선호 조건을 바꿔도 그대로 둔다.
 */
export async function updateMemberPreferences(memberId: number, prefs: ParsedPreferences): Promise<void> {
  const data: Prisma.MemberProfileUpdateInput = {};
  const reset: string[]                       = [];

  for (const [key, value] of Object.entries(prefs)) {
    if (value === null) {
      reset.push(PREF_COLUMNS[key as keyof typeof PREF_COLUMNS]);
    } else {
      (data as Record<string, unknown>)[key] = value;
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.memberProfile.update({ where: { memberId }, data });

    // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다. (getSchema 는 식별자 형식을 검증한다)
    const table = `"${getSchema()}".member_profiles`;
    for (const column of reset) {
      // column 은 위 PREF_COLUMNS 의 고정 이름만 들어온다.
      await tx.$executeRawUnsafe(`UPDATE ${table} SET ${column} = DEFAULT WHERE member_id = $1`, BigInt(memberId));
    }
  });
}
