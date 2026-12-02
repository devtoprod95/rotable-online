import "server-only";
import { connection } from "next/server";
import type { Gender, MemberStatus, PhotoKind } from "@/domain/member-options";
import { CONSENT_VERSION } from "@/domain/consents";
import type { MemberProfile, Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/lib/pagination";
import { isUniqueViolation, prisma } from "@/server/prisma";
import type { MemberEditInput } from "@/server/validators/member-edit";
import type { SignupInput } from "@/server/validators/signup";

/**
 * 회원 도메인 저장소(Prisma). 테이블명(member_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * DB 의 BigInt id 는 이 파일에서 number 로 바꿔 밖으로 내보낸다.
 */

export interface AccountRow {
  id:               number;
  phone:            string;
  passwordHash:     string;
  status:           MemberStatus;
  failedLoginCount: number;
  lockedUntil:      Date | null;
}

export interface SessionMember {
  id:          number;
  name:        string;
  gender:      Gender;
  status:      MemberStatus;
  facePhotoId: number | null; // 헤더 아바타용. 얼굴 사진 중 첫 번째
  rejectReason: string;       // 가입 거절 사유(status 가 rejected 일 때만 의미). 회원 홈에 보여 준다.
}

export interface PhotoToSave {
  kind:      PhotoKind;
  sortOrder: number;
  fileKey:   string;
  mime:      string;
  sizeBytes: number;
}

export const LOGIN_FAIL_LIMIT = 5;
export const LOGIN_LOCK_MINUTES = 10;

export async function findAccountByPhone(phone: string): Promise<AccountRow | null> {
  const row = await prisma.memberAccount.findUnique({ where: { phone } });

  return row
    ? {
        id:               Number(row.id),
        phone:            row.phone,
        passwordHash:     row.passwordHash,
        status:           row.status as MemberStatus,
        failedLoginCount: row.failedLoginCount,
        lockedUntil:      row.lockedUntil,
      }
    : null;
}

/** 로그인 실패를 1회 기록한다. 연속 실패가 한도에 닿으면 잠금 시각을 건다. */
export async function recordLoginFailure(id: number): Promise<void> {
  const { failedLoginCount } = await prisma.memberAccount.update({
    where:  { id },
    data:   { failedLoginCount: { increment: 1 } },
    select: { failedLoginCount: true },
  });

  if (failedLoginCount >= LOGIN_FAIL_LIMIT) {
    await prisma.memberAccount.update({
      where: { id },
      data:  { lockedUntil: new Date(Date.now() + LOGIN_LOCK_MINUTES * 60 * 1000) },
    });
  }
}

export async function recordLoginSuccess(id: number): Promise<void> {
  await prisma.memberAccount.update({
    where: { id },
    data:  { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
}

/** 가입: 계정 + 프로필 + 동의 + 사진을 한 트랜잭션(중첩 create)으로 저장한다. 번호가 이미 있으면 "duplicate_phone". */
export async function createMember(
  input:        SignupInput,
  passwordHash: string,
  photos:       PhotoToSave[],
): Promise<{ id: number } | "duplicate_phone"> {
  try {
    const account = await prisma.memberAccount.create({
      data: {
        phone: input.phone,
        passwordHash,
        profile: {
          create: {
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
            intro:          input.intro,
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
          },
        },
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

export async function insertSession(memberId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  await prisma.memberSession.create({ data: { memberId, tokenHash, expiresAt } });
}

export async function findMemberBySessionHash(tokenHash: string): Promise<SessionMember | null> {
  // 화면을 그리는 중에 호출된다. new Date() 는 매 요청마다 달라지는 값이라, 요청이 들어온 뒤에 계산하도록 먼저 연결을 기다린다(Cache Components).
  await connection();

  const session = await prisma.memberSession.findFirst({
    where:   {
      tokenHash,
      expiresAt: { gt: new Date() },
      member:    { status: { not: "suspended" }, profile: { isNot: null } },
    },
    include: {
      member: {
        include: {
          profile: true,
          photos:  { where: { kind: "face" }, orderBy: { sortOrder: "asc" }, take: 1 },
        },
      },
    },
  });
  const member = session?.member;

  return member?.profile
    ? {
        id:          Number(member.id),
        name:        member.profile.name,
        gender:      member.profile.gender as Gender,
        status:      member.status as MemberStatus,
        facePhotoId: member.photos[0] ? Number(member.photos[0].id) : null,
        rejectReason: member.rejectReason,
      }
    : null;
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await prisma.memberSession.deleteMany({ where: { tokenHash } });
}

/** 본인 소유 사진만 조회한다. 소유자가 다르면 null. */
export async function findOwnPhoto(
  photoId:  number,
  memberId: number,
): Promise<{ fileKey: string; mime: string } | null> {
  return prisma.memberPhoto.findFirst({ where: { id: photoId, memberId }, select: { fileKey: true, mime: true } });
}

export async function listPhotoIds(memberId: number): Promise<{ id: number; kind: PhotoKind }[]> {
  const rows = await prisma.memberPhoto.findMany({
    where:   { memberId },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }],
    select:  { id: true, kind: true },
  });

  return rows.map((r) => ({ id: Number(r.id), kind: r.kind as PhotoKind }));
}

// ───────────────────────── 관리자용 ─────────────────────────

export interface AdminMemberSummary {
  id:            number;
  phone:         string;
  name:          string;
  gender:        Gender;
  birthYear:     number;
  region:        string;
  status:        MemberStatus;
  prefPickLimit: number;
  createdAt:     Date;
  facePhotoId:   number | null;
}

const ADMIN_MEMBER_INCLUDE = {
  profile: true,
  photos:  { where: { kind: "face" }, orderBy: { sortOrder: "asc" }, take: 1 },
} as const;

export interface MemberListQuery {
  searchType: "name" | "phone"; // q 가 이름인지 휴대폰 번호인지
  q:          string;
  status:     MemberStatus | null;
  gender:     Gender | null;
  region:     string | null;    // 시·도(REGION_OPTIONS)
  page:       number;
  size:       number;
}

/** 가입한 회원 목록(검색·필터·쪽 나누기). 최신 가입순. 쪽이 범위를 넘으면 마지막 쪽으로 맞춘다. */
export async function listMembersForAdmin(query: MemberListQuery): Promise<Paged<AdminMemberSummary>> {
  const digits = query.q.replace(/\D/g, "");
  const and: Prisma.MemberAccountWhereInput[] = [{ profile: { isNot: null } }];

  if (query.status !== null) {
    and.push({ status: query.status });
  }

  if (query.q !== "") {
    and.push(
      query.searchType === "phone"
        ? { phone: { contains: digits === "" ? query.q : digits } }
        : { profile: { is: { name: { contains: query.q, mode: "insensitive" } } } },
    );
  }

  if (query.gender !== null) {
    and.push({ profile: { is: { gender: query.gender } } });
  }

  if (query.region !== null) {
    and.push({ profile: { is: { region: query.region } } });
  }

  const where: Prisma.MemberAccountWhereInput = { AND: and };

  const total = await prisma.memberAccount.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.memberAccount.findMany({
    where,
    include: ADMIN_MEMBER_INCLUDE,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  const items = rows.flatMap((row) =>
    row.profile
      ? [{
          id:            Number(row.id),
          phone:         row.phone,
          name:          row.profile.name,
          gender:        row.profile.gender as Gender,
          birthYear:     row.profile.birthYear,
          region:        row.profile.region,
          status:        row.status as MemberStatus,
          prefPickLimit: row.prefPickLimit,
          createdAt:     row.createdAt,
          facePhotoId:   row.photos[0] ? Number(row.photos[0].id) : null,
        }]
      : [],
  );

  return { items, total, page, size: query.size };
}

export interface AdminMemberDetail extends AdminMemberSummary {
  rejectReason: string;
  profile:      MemberProfile;
  photos:  { id: number; kind: PhotoKind }[];
}

export async function findMemberForAdmin(id: number): Promise<AdminMemberDetail | null> {
  const row = await prisma.memberAccount.findUnique({
    where:   { id },
    include: { profile: true, photos: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } },
  });
  if (row === null || row.profile === null) {
    return null;
  }

  const face = row.photos.find((p) => p.kind === "face");

  return {
    id:            Number(row.id),
    phone:         row.phone,
    name:          row.profile.name,
    gender:        row.profile.gender as Gender,
    birthYear:     row.profile.birthYear,
    region:        row.profile.region,
    status:        row.status as MemberStatus,
    prefPickLimit: row.prefPickLimit,
    createdAt:     row.createdAt,
    facePhotoId:   face ? Number(face.id) : null,
    rejectReason:  row.rejectReason,
    profile:       row.profile,
    photos:        row.photos.map((p) => ({ id: Number(p.id), kind: p.kind as PhotoKind })),
  };
}

/** 심사대기(또는 거절된) 회원을 승인(active)하고 선호 조건 최대 수를 정한다. 거절 기록은 지운다. 대상이 아니면 false. */
export async function approveMember(id: number, prefPickLimit: number): Promise<boolean> {
  const { count } = await prisma.memberAccount.updateMany({
    where: { id, status: { in: ["pending", "rejected"] } },
    data:  { status: "active", prefPickLimit, approvedAt: new Date(), rejectReason: "", rejectedAt: null },
  });

  return count > 0;
}

/** 심사대기 회원의 가입을 거절하고 사유를 저장한다(회원도 홈에서 본다). 심사대기가 아니면 false. */
export async function rejectMember(id: number, reason: string): Promise<boolean> {
  const { count } = await prisma.memberAccount.updateMany({
    where: { id, status: "pending" },
    data:  { status: "rejected", rejectReason: reason, rejectedAt: new Date() },
  });

  return count > 0;
}

/** 관리자가 회원의 프로필·선호 조건을 고쳐 저장한다. 회원이 없으면 false. */
export async function updateMemberProfile(id: number, data: MemberEditInput): Promise<boolean> {
  const { count } = await prisma.memberProfile.updateMany({ where: { memberId: id }, data });

  return count > 0;
}

/** 관리자가 사진을 볼 때 쓴다. 소유자를 따지지 않는다. 호출 전에 관리자 확인이 필요하다. */
export async function findPhotoById(photoId: number): Promise<{ fileKey: string; mime: string } | null> {
  return prisma.memberPhoto.findUnique({ where: { id: photoId }, select: { fileKey: true, mime: true } });
}

/** 관리자 대시보드용. 상태별 회원 수. */
export async function countMembersByStatus(): Promise<Record<MemberStatus, number>> {
  const rows   = await prisma.memberAccount.groupBy({ by: ["status"], _count: { _all: true } });
  const counts: Record<MemberStatus, number> = { pending: 0, active: 0, rejected: 0, suspended: 0 };

  for (const row of rows) {
    counts[row.status as MemberStatus] = row._count._all;
  }

  return counts;
}
