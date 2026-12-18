import "server-only";
import type { Gender, MemberStatus, PhotoKind } from "@/features/member/domain/member-options";
import type { MemberProfile } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";
import { suspendMembers } from "@/features/introduction/server/repository";
import { applyHeldTickets, findPrefPickLimit } from "@/features/payment/server/repository";
import { type AdminMemberSummary, findRejoinedPhones } from "./admin-list";

/** 관리자 회원 상세와 심사(승인·거절·상태 변경). */

export interface AdminMemberDetail extends AdminMemberSummary {
  rejectReason:   string;
  suspendReason:  string;      // 정지 사유. 빈 문자열=정지된 적 없음
  suspendedAt:    Date | null; // 정지한 시각
  reapplyMessage: string;
  reappliedAt:    Date | null;
  prefPicks:      string[]; // 회원이 고른 중요 선호 조건 키(src/features/member/domain/pref-items.ts)
  profile:        MemberProfile;
  // photos 는 상세에서는 신분증·직업 증명까지 모든 종류의 사진이다.
}

export async function findMemberForAdmin(id: number): Promise<AdminMemberDetail | null> {
  const row = await prisma.memberAccount.findUnique({
    where:   { id },
    include: { profile: true, prefPicks: true, photos: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } },
  });
  if (row === null || row.profile === null) {
    return null;
  }

  return {
    id:            Number(row.id),
    phone:         row.phone,
    name:          row.profile.name,
    gender:        row.profile.gender as Gender,
    birthYear:     row.profile.birthYear,
    region:        row.profile.region,
    autoSuspendExempt: row.autoSuspendExempt,
    status:        row.status as MemberStatus,
    prefPickLimit: await findPrefPickLimit(Number(row.id)),
    createdAt:     row.createdAt,
    lastLoginAt:   row.lastLoginAt,
    lastActiveAt:  row.lastActiveAt,
    reapplied:     row.reappliedAt !== null,
    rejoined:      (await findRejoinedPhones([row.phone])).has(row.phone),
    rejectReason:   row.rejectReason,
    suspendReason:  row.suspendReason,
    suspendedAt:    row.suspendedAt,
    reapplyMessage: row.reapplyMessage,
    reappliedAt:   row.reappliedAt,
    prefPicks:     row.prefPicks.map((p) => p.prefKey),
    profile:       row.profile,
    photos:        row.photos.map((p) => ({ id: Number(p.id), kind: p.kind as PhotoKind })),
  };
}

/** 심사대기 회원을 승인(active)한다. 거절·재요청 기록은 지운다. 대상이 아니면 false. 선호 조건 개수는 회원 행의 기본값(1)이고 회원 상세에서 바꾼다. */
export async function approveMember(id: number): Promise<boolean> {
  const { count } = await prisma.memberAccount.updateMany({
    where: { id, status: "pending" },
    data:  { status: "active", approvedAt: new Date(), rejectReason: "", rejectedAt: null, reapplyMessage: "", reappliedAt: null },
  });

  return count > 0;
}

/** 심사대기 회원의 승인을 거절하고 사유를 저장한다(회원도 홈에서 본다). 재요청 기록은 비운다. 심사대기가 아니면 false. */
export async function rejectMember(id: number, reason: string): Promise<boolean> {
  const { count } = await prisma.memberAccount.updateMany({
    where: { id, status: "pending" },
    data:  { status: "rejected", rejectReason: reason, rejectedAt: new Date(), reapplyMessage: "", reappliedAt: null },
  });

  return count > 0;
}

/**
 * 목록 일괄 상태 변경 한 명분. 현재 상태가 BULK_STATUS_FROM 에 맞지 않으면 false 로 건너뛴다.
 * - active: 심사 대기는 승인(approveMember), 승인 거절·정지는 복구(거절·정지 기록을 지운다).
 * - rejected: 심사 대기만(rejectMember). suspended: 승인 완료만(사유·시각 기록). pending: 승인 거절만 심사 대기로 되돌린다.
 * 돌려주는 값: "approved"(심사 대기를 승인함) | "changed"(그 밖의 변경) | false(건너뜀).
 */
export async function changeMemberStatus(id: number, target: MemberStatus, { reason }: { reason: string }): Promise<"approved" | "changed" | false> {
  if (target === "active") {
    if (await approveMember(id)) {
      return "approved";
    }

    const { count } = await prisma.memberAccount.updateMany({
      where: { id, status: { in: ["rejected", "suspended"] } },
      // approvedAt 은 "마지막으로 승인·복구한 시각"으로 갱신한다(선호 조건 저장 기한을 복구한 때부터 다시 센다. 예약 작업 suspend-pref-unsaved).
      data:  { status: "active", approvedAt: new Date(), rejectReason: "", rejectedAt: null, reapplyMessage: "", reappliedAt: null, suspendReason: "", suspendedAt: null },
    });
    if (count === 0) {
      return false;
    }

    await prisma.memberAccount.updateMany({ where: { id, approvedAt: null }, data: { approvedAt: new Date() } });
    // 정지 중에 지급한 보유 매칭권은 승인 완료일 때만 쓰이므로(applyHeldTickets) 복구한 뒤 바로 써서, 미구매로 다시 정지되지 않게 한다.
    await applyHeldTickets(id);

    return "changed";
  }

  if (target === "rejected") {
    return (await rejectMember(id, reason)) ? "changed" : false;
  }

  const { count } = target === "suspended"
    ? { count: (await suspendMembers([id], reason, "manual")).length } // 정지는 소개 정리까지 함께 한다
    : await prisma.memberAccount.updateMany({ where: { id, status: "rejected" }, data: { status: "pending", rejectReason: "", rejectedAt: null } });

  return count > 0 ? "changed" : false;
}

export async function setAutoSuspendExempt(memberIds: number[], exempt: boolean): Promise<number> {
  const { count } = await prisma.memberAccount.updateMany({
    where: { id: { in: memberIds }, status: { not: "withdrawn" }, autoSuspendExempt: !exempt },
    data:  { autoSuspendExempt: exempt },
  });

  return count;
}
