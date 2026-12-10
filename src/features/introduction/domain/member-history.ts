/**
 * 관리자 회원별 소개·매칭 이력(모달 MemberHistoryButton, API /api/admin/members/:id/history)의 탭·정렬. 두 곳이 같은 값을 쓴다.
 * received = 이 회원이 소개받은 기록, matched = 그중 매칭 성사, introduced = 이 회원이 다른 회원에게 소개된 기록.
 */
export const MEMBER_HISTORY_TABS = [
  { value: "received",   label: "받은 소개",   icon: "inbox" },
  { value: "matched",    label: "매칭 성사",   icon: "heart-handshake" },
  { value: "introduced", label: "소개된 이력", icon: "send" },
] as const;

export const MEMBER_HISTORY_SORTS = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
] as const;

export type MemberHistoryTab  = (typeof MEMBER_HISTORY_TABS)[number]["value"];
export type MemberHistorySort = (typeof MEMBER_HISTORY_SORTS)[number]["value"];
