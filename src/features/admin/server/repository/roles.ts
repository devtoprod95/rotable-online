import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { isUniqueViolation, prisma } from "@/shared/server/prisma";
import type { RoleDetail } from "./types";

/** 역할(권한) 목록·만들기·수정·삭제. */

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
