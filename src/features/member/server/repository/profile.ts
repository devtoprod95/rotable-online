import "server-only";
import { normalizeVisibility, type VisibilityKey } from "@/features/member/domain/profile-visibility";
import type { Prisma } from "@/generated/prisma/client";
import { getSchema, prisma } from "@/shared/server/prisma";
import type { MemberEditInput } from "@/features/member/server/member-edit";
import type { MemberProfileForm } from "@/features/member/domain/member-profile-form";
import type { ParsedPreferences } from "@/features/auth/server/signup-validator";
import type { ProfileTexts } from "@/features/member/domain/profile-text-form";

/** 공개 항목·프로필·선호 조건·중요 조건 선택. */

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

/** 선호 선택 화면에 필요한 값: 운영진이 정한 개수, 선호 조건(프로필), 이미 고른 항목 키. 회원이 없으면 null. */
/** 회원이 가진 중요 조건 개수(member_accounts.pref_pick_limit, 기본 1). 회원이 없으면 0. */
export async function findPrefPickBase(memberId: number): Promise<number> {
  const row = await prisma.memberAccount.findUnique({ where: { id: memberId }, select: { prefPickLimit: true } });

  return row?.prefPickLimit ?? 0;
}

/**
 * 회원이 가진 중요 조건 개수를 limit 개로 바꾼다(더하는 것이 아니라 그 값으로 바꾼다). 운영진이 지급 폼에서 따로 결제받은 개수를 넣거나 고칠 때 쓴다.
 * 이미 고른 조건이 새 개수보다 많으면 고른 조건을 지우고 저장 전으로 돌려, 회원이 새 개수 안에서 다시 고르게 한다(소개는 다시 저장한 뒤에 한다).
 * 돌려주는 값: "ok" | "reset"(고른 조건을 지움) | false(회원 없음).
 */
export async function updatePrefPickLimit(memberId: number, limit: number): Promise<"ok" | "reset" | false> {
  return prisma.$transaction(async (tx) => {
    const picks = await tx.memberPrefPick.count({ where: { memberId } });
    const { count } = await tx.memberAccount.updateMany({ where: { id: memberId }, data: { prefPickLimit: limit } });
    if (count === 0) {
      return false as const;
    }

    if (picks <= limit) {
      return "ok" as const;
    }

    await tx.memberPrefPick.deleteMany({ where: { memberId } });
    await tx.memberAccount.update({ where: { id: memberId }, data: { prefPicksSavedAt: null } });

    return "reset" as const;
  });
}

/** 여러 회원의 중요 조건 개수를 한 번에 limit 개로 바꾼다(회원 목록 일괄). 바꾼 수와, 고른 조건을 지운 수를 돌려준다. 승인 완료·심사 대기 회원만 바꾼다. */
export async function updatePrefPickLimits(memberIds: number[], limit: number): Promise<{ changed: number; reset: number; skipped: number }> {
  const targets = (await prisma.memberAccount.findMany({ where: { id: { in: memberIds }, status: { in: ["active", "pending"] } }, select: { id: true } })).map((m) => Number(m.id));
  let reset = 0;

  for (const id of targets) {
    if ((await updatePrefPickLimit(id, limit)) === "reset") {
      reset += 1;
    }
  }

  return { changed: targets.length, reset, skipped: memberIds.length - targets.length };
}

export async function findPickData(memberId: number): Promise<{ limit: number; profile: MemberProfileForm; picks: string[]; savedAt: Date | null } | null> {
  const account = await prisma.memberAccount.findUnique({ where: { id: memberId }, include: { prefPicks: true } });
  const profile = await findProfileForm(memberId);

  return account && profile ? { limit: account.prefPickLimit, profile, picks: account.prefPicks.map((p) => p.prefKey), savedAt: account.prefPicksSavedAt } : null;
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
 * 이미 고른 중요 조건(member_pref_picks)은 항목 키만 저장하므로 선호 조건을 바꿔도 그대로 둔다.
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
