import { MemberStatusBadge } from "@/features/member/components/MemberStatusBadge";
import { MEMBER_STATUS, type MemberStatus } from "@/features/member/domain/member-options";

/**
 * 회원 목록의 상태 배지. 정지 회원은 배지 아래에 정지 사유를 항상 보여 준다(모바일에서 누르거나 올릴 필요 없음).
 * 사유의 원본은 member_accounts.suspend_reason 이다.
 */
export function MemberStatusWithReason({ status, suspendReason }: { status: MemberStatus; suspendReason: string }) {
  return (
    <>
      <MemberStatusBadge status={status} />
      {status === MEMBER_STATUS.SUSPENDED && suspendReason !== "" ? <div className="text-secondary small text-break mt-1">정지 사유: {suspendReason}</div> : null}
    </>
  );
}
