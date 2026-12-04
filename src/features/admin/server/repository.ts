import "server-only";
import { connection } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { isUniqueViolation, prisma } from "@/shared/server/prisma";

/**
 * 관리자 도메인 저장소(Prisma). 테이블명(admin_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다. 회원(member_*)과는 별개다.
 * DB 의 BigInt id 는 이 파일에서 number 로 바꿔 밖으로 내보낸다.
 */

export const ADMIN_LOGIN_FAIL_LIMIT = 5;
export const ADMIN_LOGIN_LOCK_MINUTES = 10;

export interface AdminAccountRow {
  id:           number;
  username:     string;
  name:         string;
  passwordHash: string;
  isActive:     boolean;
  lockedUntil:  Date | null;
}

export interface AdminSessionInfo {
  adminId:  number;
  username: string;
  name:     string;
  roles:    string[];      // 역할명(admin_roles.name)
  pages:    string[];      // 역할들이 허용한 권한 항목의 합집합
}

export interface AdminListItem {
  id:          number;
  username:    string;
  name:        string;
  isActive:    boolean;
  lastLoginAt: Date | null;
  createdAt:   Date;
  roleNames:   string[]; // 역할 표시 이름
}

export interface AdminDetail extends AdminListItem {
  roleIds: number[];
}

export interface RoleListItem {
  id:          number;
  name:        string;
  displayName: string;
  isSystem:    boolean;
  adminCount:  number;
  pageCount:   number;
}

export interface RoleDetail extends RoleListItem {
  pages: string[];
}

// ───────────────────────── 로그인·세션 ─────────────────────────

export async function findAdminByUsername(username: string): Promise<AdminAccountRow | null> {
  const row = await prisma.adminAccount.findUnique({ where: { username } });

  return row
    ? {
        id:           Number(row.id),
        username:     row.username,
        name:         row.name,
        passwordHash: row.passwordHash,
        isActive:     row.isActive,
        lockedUntil:  row.lockedUntil,
      }
    : null;
}

export async function recordAdminLoginFailure(id: number): Promise<void> {
  const { failedLoginCount } = await prisma.adminAccount.update({
    where:  { id },
    data:   { failedLoginCount: { increment: 1 } },
    select: { failedLoginCount: true },
  });

  if (failedLoginCount >= ADMIN_LOGIN_FAIL_LIMIT) {
    await prisma.adminAccount.update({
      where: { id },
      data:  { lockedUntil: new Date(Date.now() + ADMIN_LOGIN_LOCK_MINUTES * 60 * 1000) },
    });
  }
}

export async function recordAdminLoginSuccess(id: number): Promise<void> {
  await prisma.adminAccount.update({
    where: { id },
    data:  { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
}

export async function insertAdminSession(adminId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  await prisma.adminSession.create({ data: { adminId, tokenHash, expiresAt } });
}

export async function deleteAdminSession(tokenHash: string): Promise<void> {
  await prisma.adminSession.deleteMany({ where: { tokenHash } });
}

/** 세션 토큰으로 관리자와 허용 항목을 찾는다. 만료됐거나 정지된 계정이면 null. */
export async function findAdminBySessionHash(tokenHash: string): Promise<AdminSessionInfo | null> {
  // 화면을 그리는 중에 호출된다. new Date() 는 매 요청마다 달라지는 값이라, 요청이 들어온 뒤에 계산하도록 먼저 연결을 기다린다(Cache Components).
  await connection();

  const session = await prisma.adminSession.findFirst({
    where:   { tokenHash, expiresAt: { gt: new Date() } },
    include: { admin: { include: { roles: { include: { role: { include: { pages: true } } } } } } },
  });
  if (session === null) {
    return null;
  }

  const admin = session.admin;
  if (!admin.isActive) {
    return null;
  }

  return {
    adminId:  Number(admin.id),
    username: admin.username,
    name:     admin.name,
    roles:    admin.roles.map((ar) => ar.role.name),
    pages:    [...new Set(admin.roles.flatMap((ar) => ar.role.pages.map((p) => p.pageKey)))],
  };
}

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

/** 정지·삭제·비밀번호 변경으로 끊어야 할 때 그 관리자의 세션을 모두 지운다. */
export async function deleteAdminSessions(adminId: number): Promise<void> {
  await prisma.adminSession.deleteMany({ where: { adminId } });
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

// ───────────────────────── 역할 ─────────────────────────

const ROLE_INCLUDE = { pages: true, _count: { select: { accounts: true } } } as const;

type RoleRow = Prisma.AdminRoleGetPayload<{ include: typeof ROLE_INCLUDE }>;

function toRole(row: RoleRow): RoleDetail {
  const pages = row.pages.map((p) => p.pageKey).sort();

  return {
    id:          Number(row.id),
    name:        row.name,
    displayName: row.displayName,
    isSystem:    row.isSystem,
    adminCount:  row._count.accounts,
    pageCount:   pages.length,
    pages,
  };
}

export async function listRoles(): Promise<RoleDetail[]> {
  const rows = await prisma.adminRole.findMany({ include: ROLE_INCLUDE, orderBy: { id: "asc" } });

  return rows.map(toRole);
}

export type RoleSort = "system" | "newest" | "name";

const ROLE_ORDER: Record<RoleSort, Prisma.AdminRoleOrderByWithRelationInput[]> = {
  system: [{ isSystem: "desc" }, { id: "asc" }],
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  name:   [{ displayName: "asc" }, { id: "asc" }],
};

export interface RoleListQuery {
  searchType: "displayName" | "name"; // 권한명 / 역할 코드
  sort:       RoleSort;
  q:          string;
  page:       number;
  size:       number;
}

/** 권한 목록(검색·정렬·쪽 나누기). */
export async function listRolesPaged(query: RoleListQuery): Promise<Paged<RoleDetail>> {
  const where: Prisma.AdminRoleWhereInput =
    query.q === ""
      ? {}
      : query.searchType === "name"
        ? { name: { contains: query.q, mode: "insensitive" } }
        : { displayName: { contains: query.q, mode: "insensitive" } };

  const total = await prisma.adminRole.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.adminRole.findMany({
    where,
    include: ROLE_INCLUDE,
    orderBy: ROLE_ORDER[query.sort],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return { items: rows.map(toRole), total, page, size: query.size };
}

export async function findRole(id: number): Promise<RoleDetail | null> {
  const row = await prisma.adminRole.findUnique({ where: { id }, include: ROLE_INCLUDE });

  return row ? toRole(row) : null;
}

/** 역할명이 이미 있으면 "duplicate_name". */
export async function createRole(name: string, displayName: string, pages: string[]): Promise<{ id: number } | "duplicate_name"> {
  try {
    const created = await prisma.adminRole.create({
      data:   { name, displayName, pages: { create: pages.map((pageKey) => ({ pageKey })) } },
      select: { id: true },
    });

    return { id: Number(created.id) };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return "duplicate_name";
    }

    throw error;
  }
}

/** 시스템 역할은 바꾸지 않는다. 없거나 시스템 역할이면 false. */
export async function updateRole(id: number, displayName: string, pages: string[]): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.adminRole.updateMany({ where: { id, isSystem: false }, data: { displayName } });
    if (count === 0) {
      return false;
    }

    await tx.adminRolePage.deleteMany({ where: { roleId: id } });
    await tx.adminRolePage.createMany({ data: pages.map((pageKey) => ({ roleId: id, pageKey })) });

    return true;
  });
}

/** 시스템 역할이거나 배정된 관리자가 있으면 삭제하지 않는다. */
export async function deleteRole(id: number): Promise<"ok" | "not_found" | "system" | "in_use"> {
  const role = await findRole(id);
  if (role === null) {
    return "not_found";
  }

  if (role.isSystem) {
    return "system";
  }

  if (role.adminCount > 0) {
    return "in_use";
  }

  await prisma.adminRole.deleteMany({ where: { id } });

  return "ok";
}
