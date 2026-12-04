import "server-only";
import { ADMIN_LIMITS, SUPER_ROLE, adminPasswordError, isGrantablePage } from "@/features/admin/domain/admin-pages";
import {
  allRolesExist,
  countActiveSuperAdmins,
  createAdmin,
  createRole,
  deleteAdmin,
  deleteAdminSessions,
  deleteRole,
  listRoles,
  updateAdmin,
  updateRole,
} from "@/features/admin/server/repository";
import { hashPassword } from "@/features/auth/server/password";

/** 관리자·역할 관리. 호출하는 쪽(API)이 최고관리자인지 먼저 확인한다. */

export type ManageResult = { ok: true; id?: number } | { ok: false; message: string; status: number };

const fail = (message: string, status = 400): ManageResult => ({ ok: false, message, status });

const isIdList = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((v) => Number.isInteger(v) && v > 0);

export interface AdminInput {
  username?: unknown;
  name?:     unknown;
  password?: unknown;
  isActive?: unknown;
  roleIds?:  unknown;
}

/** 이 변경 후에도 로그인할 수 있는(활성) 최고관리자가 남는가. */
async function keepsSuperAdmin(adminId: number, roleIds: number[], isActive: boolean): Promise<boolean> {
  const superRole = (await listRoles()).find((r) => r.name === SUPER_ROLE);
  if (superRole === undefined || (roleIds.includes(superRole.id) && isActive)) {
    return true;
  }

  return (await countActiveSuperAdmins(SUPER_ROLE, adminId)) > 0;
}

export async function saveAdmin(id: number | null, input: AdminInput): Promise<ManageResult> {
  const username = typeof input.username === "string" ? input.username.trim() : "";
  const name     = typeof input.name === "string" ? input.name.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const isActive = input.isActive !== false;
  const roleIds  = isIdList(input.roleIds) ? [...new Set(input.roleIds)] : null;

  if (!/^[A-Za-z0-9_]+$/.test(username) || username.length < ADMIN_LIMITS.USERNAME_MIN || username.length > ADMIN_LIMITS.USERNAME_MAX) {
    return fail(`아이디는 영문·숫자·_ 로 ${ADMIN_LIMITS.USERNAME_MIN}~${ADMIN_LIMITS.USERNAME_MAX}자로 정해 주세요.`);
  }

  if (name === "" || name.length > ADMIN_LIMITS.NAME_MAX) {
    return fail(`이름은 1~${ADMIN_LIMITS.NAME_MAX}자로 입력해 주세요.`);
  }

  if (roleIds === null || !(await allRolesExist(roleIds))) {
    return fail("역할을 다시 선택해 주세요.");
  }

  // 새 관리자는 비밀번호가 필수. 수정 때는 입력했을 때만 바꾼다.
  const passwordError = id === null || password !== "" ? adminPasswordError(password) : null;
  if (passwordError !== null) {
    return fail(passwordError);
  }

  const passwordHash = password === "" ? null : await hashPassword(password);

  if (id === null) {
    const created = await createAdmin({ username, name, passwordHash: passwordHash as string, isActive, roleIds });

    return created === "duplicate_username" ? fail("이미 사용 중인 아이디예요.", 409) : { ok: true, id: created.id };
  }

  if (!(await keepsSuperAdmin(id, roleIds, isActive))) {
    return fail("마지막 최고관리자는 정지하거나 역할을 뺄 수 없어요.", 409);
  }

  const updated = await updateAdmin(id, { username, name, passwordHash, isActive, roleIds });
  if (updated === "duplicate_username") {
    return fail("이미 사용 중인 아이디예요.", 409);
  }

  if (!updated) {
    return fail("관리자를 찾을 수 없어요.", 404);
  }

  // 정지하거나 비밀번호를 바꾸면 로그인 중인 세션을 끊는다. (역할 변경은 매 요청마다 DB 에서 읽으므로 바로 반영된다)
  if (!isActive || passwordHash !== null) {
    await deleteAdminSessions(id);
  }

  return { ok: true, id };
}

export async function removeAdmin(id: number, currentAdminId: number): Promise<ManageResult> {
  if (id === currentAdminId) {
    return fail("지금 로그인한 계정은 지울 수 없어요.", 409);
  }

  if (!(await keepsSuperAdmin(id, [], false))) {
    return fail("마지막 최고관리자는 지울 수 없어요.", 409);
  }

  return (await deleteAdmin(id)) ? { ok: true } : fail("관리자를 찾을 수 없어요.", 404);
}

export interface RoleInput {
  name?:        unknown;
  displayName?: unknown;
  pages?:       unknown;
}

export async function saveRole(id: number | null, input: RoleInput): Promise<ManageResult> {
  const name        = typeof input.name === "string" ? input.name.trim() : "";
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  const pages       = Array.isArray(input.pages) && input.pages.every((p) => typeof p === "string") ? [...new Set(input.pages as string[])] : null;

  if (displayName === "" || displayName.length > ADMIN_LIMITS.ROLE_NAME_MAX) {
    return fail(`권한명은 1~${ADMIN_LIMITS.ROLE_NAME_MAX}자로 입력해 주세요.`);
  }

  if (pages === null || !pages.every(isGrantablePage)) {
    return fail("허용할 항목을 다시 선택해 주세요.");
  }

  if (id === null) {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name) || name.length > ADMIN_LIMITS.ROLE_NAME_MAX || name === SUPER_ROLE) {
      return fail("역할 코드는 영문으로 시작하는 영문·숫자·_ 로 정해 주세요. (superAdmin 은 쓸 수 없어요)");
    }

    const created = await createRole(name, displayName, pages);

    return created === "duplicate_name" ? fail("이미 있는 역할 코드예요.", 409) : { ok: true, id: created.id };
  }

  return (await updateRole(id, displayName, pages)) ? { ok: true, id } : fail("기본 역할은 바꿀 수 없거나 찾을 수 없는 역할이에요.", 404);
}

export async function removeRole(id: number): Promise<ManageResult> {
  const result = await deleteRole(id);

  switch (result) {
    case "ok":
      return { ok: true };
    case "system":
      return fail("기본 역할은 지울 수 없어요.", 409);
    case "in_use":
      return fail("이 역할을 가진 관리자가 있어요. 먼저 다른 역할로 바꿔 주세요.", 409);
    default:
      return fail("역할을 찾을 수 없어요.", 404);
  }
}
