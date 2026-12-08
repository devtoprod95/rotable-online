import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { isUniqueViolation, prisma } from "@/shared/server/prisma";
import type { AdminDetail, AdminListItem } from "./types";

/** 관리자 계정(목록·상세·만들기·수정·삭제)과 역할 배정 확인. */

// ───────────────────────── 관리자 계정 ─────────────────────────

const ADMIN_INCLUDE = { roles: { include: { role: true }, orderBy: { roleId: "asc" } } } as const;

type AdminRow = Prisma.AdminAccountGetPayload<{ include: typeof ADMIN_INCLUDE }>;

function toAdmin(row: AdminRow): AdminDetail {
  return {
    id:          Number(row.id),
    username:    row.username,
    name:        row.name,
    isActive:    row.isActive,
    lastLoginAt: row.lastLoginAt,
    createdAt:   row.createdAt,
    roleNames:   row.roles.map((ar) => ar.role.displayName),
    roleIds:     row.roles.map((ar) => Number(ar.roleId)),
  };
}

/** 관리자 목록 정렬 (기본 newest). login 은 마지막 로그인이 최근인 순(로그인한 적 없는 계정은 맨 뒤). */
export type AdminSort = "newest" | "oldest" | "name" | "login";

const ADMIN_ORDER: Record<AdminSort, Prisma.AdminAccountOrderByWithRelationInput[]> = {
  newest: [{ id: "desc" }],
  oldest: [{ id: "asc" }],
  name:   [{ name: "asc" }, { id: "asc" }],
  login:  [{ lastLoginAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
};

export interface AdminListQuery {
  searchType: "username" | "name";
  sort:       AdminSort;
  q:          string;
  active:     "all" | "active" | "inactive";
  roleId:     number | null; // 이 권한을 가진 관리자만
  page:       number;
  size:       number;
}

/** 관리자 목록(검색·필터·쪽 나누기). 최신 등록순. */
export async function listAdmins(query: AdminListQuery): Promise<Paged<AdminListItem>> {
  const where: Prisma.AdminAccountWhereInput = {
    ...(query.active === "all" ? {} : { isActive: query.active === "active" }),
    ...(query.roleId === null ? {} : { roles: { some: { roleId: query.roleId } } }),
    ...(query.q === ""
      ? {}
      : query.searchType === "username"
        ? { username: { contains: query.q, mode: "insensitive" as const } }
        : { name: { contains: query.q, mode: "insensitive" as const } }),
  };

  const total = await prisma.adminAccount.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.adminAccount.findMany({
    where,
    include: ADMIN_INCLUDE,
    orderBy: ADMIN_ORDER[query.sort],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return { items: rows.map(toAdmin), total, page, size: query.size };
}

export async function findAdmin(id: number): Promise<AdminDetail | null> {
  const row = await prisma.adminAccount.findUnique({ where: { id }, include: ADMIN_INCLUDE });

  return row ? toAdmin(row) : null;
}

export interface AdminWrite {
  username:     string;
  name:         string;
  passwordHash: string | null; // 수정 때 null 이면 비밀번호를 바꾸지 않는다
  isActive:     boolean;
  roleIds:      number[];
}

/** 아이디가 이미 있으면 "duplicate_username". */
export async function createAdmin(input: AdminWrite & { passwordHash: string }): Promise<{ id: number } | "duplicate_username"> {
  try {
    const created = await prisma.adminAccount.create({
      data: {
        username:     input.username,
        name:         input.name,
        passwordHash: input.passwordHash,
        isActive:     input.isActive,
        roles:        { create: input.roleIds.map((roleId) => ({ roleId })) },
      },
      select: { id: true },
    });

    return { id: Number(created.id) };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return "duplicate_username";
    }

    throw error;
  }
}

/** 없으면 false, 아이디가 겹치면 "duplicate_username". */
export async function updateAdmin(id: number, input: AdminWrite): Promise<boolean | "duplicate_username"> {
  try {
    await prisma.adminAccount.update({
      where: { id },
      data:  {
        username:     input.username,
        name:         input.name,
        isActive:     input.isActive,
        passwordHash: input.passwordHash ?? undefined,
        roles:        { deleteMany: {}, create: input.roleIds.map((roleId) => ({ roleId })) },
      },
    });

    return true;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return "duplicate_username";
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return false;
    }

    throw error;
  }
}

export async function deleteAdmin(id: number): Promise<boolean> {
  const { count } = await prisma.adminAccount.deleteMany({ where: { id } });

  return count > 0;
}

/** 이 역할 id 들이 모두 존재하는가. */
export async function allRolesExist(roleIds: number[]): Promise<boolean> {
  const unique = [...new Set(roleIds)];

  return unique.length === 0 || (await prisma.adminRole.count({ where: { id: { in: unique } } })) === unique.length;
}

/** superAdmin 역할을 가진 활성 관리자 수(excludeAdminId 제외). 마지막 최고관리자를 지우거나 정지하는 것을 막는 데 쓴다. */
export async function countActiveSuperAdmins(superRoleName: string, excludeAdminId: number | null): Promise<number> {
  return prisma.adminAccount.count({
    where: {
      isActive: true,
      roles:    { some: { role: { name: superRoleName } } },
      ...(excludeAdminId === null ? {} : { id: { not: excludeAdminId } }),
    },
  });
}
