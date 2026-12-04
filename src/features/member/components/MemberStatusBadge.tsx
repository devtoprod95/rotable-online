import { MEMBER_STATUS, MEMBER_STATUS_LABEL, type MemberStatus } from "@/features/member/domain/member-options";

const COLOR: Record<MemberStatus, string> = {
  [MEMBER_STATUS.PENDING]:   "bg-yellow-lt",
  [MEMBER_STATUS.ACTIVE]:    "bg-green-lt",
  [MEMBER_STATUS.REJECTED]:  "bg-orange-lt",
  [MEMBER_STATUS.SUSPENDED]: "bg-red-lt",
  [MEMBER_STATUS.WITHDRAWN]: "bg-secondary-lt",
};

/** 회원 상태 배지. 이름은 domain 의 MEMBER_STATUS_LABEL, 색은 docs/design/admin.md 의 상태 표를 따른다. */
export function MemberStatusBadge({ status }: { status: MemberStatus }) {
  return <span className={`badge ${COLOR[status]}`}>{MEMBER_STATUS_LABEL[status]}</span>;
}
