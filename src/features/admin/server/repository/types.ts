import "server-only";

/** 관리자 저장소가 밖으로 내보내는 행 모양과 로그인 잠금 기준. */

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
