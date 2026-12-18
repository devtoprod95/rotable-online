import type { QuickFilter } from "@/features/member/components/MemberSearch";
import { GENDER, GENDER_OPTIONS, MEMBER_STATUS, MEMBER_STATUS_LABEL, REGION_OPTIONS, SELECTABLE_MEMBER_STATUSES } from "@/features/member/domain/member-options";
import { PREF_ITEMS } from "@/features/member/domain/pref-items";
import type { MemberAgeGroup, MemberSort } from "@/features/member/server/repository";

/**
 * 관리자 회원 목록(/admin/members)의 필터·정렬 선택지. 값은 주소(?status= 등)에 그대로 담긴다. 첫 항목이 기본값이다.
 * 판정은 저장소(listMembersForAdmin)가 하고, 여기는 화면에 보일 선택지만 정한다.
 */

/** 상태 필터. 첫 항목(정지 제외)이 기본값이다. all = 정지 포함 전체. 판정은 저장소(listMembersForAdmin). */
export const STATUS_FILTER: { value: string; label: string }[] = [
  { value: "unsuspended", label: "정지 제외" },
  { value: "all",         label: "전체" },
  ...SELECTABLE_MEMBER_STATUSES.map((status) => ({ value: status, label: MEMBER_STATUS_LABEL[status] })),
];

/** 정렬. 첫 항목(가입 최신순)이 기본값이다. */
export const SORT_FILTER: { value: MemberSort; label: string }[] = [
  { value: "newest", label: "가입 최신순" },
  { value: "oldest", label: "가입 오래된순" },
  { value: "name",   label: "이름순" },
  { value: "login",  label: "최근 로그인순" },
  { value: "intro",  label: "마지막 소개 오래된순" },
  { value: "score",  label: "점수 높은순" },
];

/** 소개 필요: 승인 완료 · 남은 소개 수 있음 · 마지막 소개로부터 이틀(INTRO_INTERVAL_HOURS)이 지남. 소개받은 적 없으면 바로 대상이다. */
export const INTRO_FILTER = [
  { value: "all",    label: "전체" },
  { value: "needed", label: "소개 필요" },
];

export const QUOTA_FILTER = [
  { value: "all",  label: "전체" },
  { value: "has",  label: "남은 소개 있음" },
  { value: "none", label: "남은 소개 없음" },
];

export const AGE_FILTER: { value: MemberAgeGroup; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "20",  label: "20대" },
  { value: "30",  label: "30대" },
  { value: "40",  label: "40대" },
  { value: "50",  label: "50대 이상" },
];

/** 선호 조건을 저장했는가(회원 화면과 같은 판정). 0개 저장도 저장이다. "저장 전"이면 소개 필요가 아니고 소개할 수 없다. */
export const PICKED_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "저장함" },
  { value: "no",  label: "저장 전" },
];

/** 매칭권 미구매로 묶인 회원만. */
export const HOLD_FILTER = [
  { value: "all",  label: "전체" },
  { value: "held", label: "묶인 회원만" },
];

/** 이 항목을 중요 선호 조건으로 고른 회원. 항목 목록의 원본은 PREF_ITEMS. */
export const PREF_KEY_FILTER = [{ value: "all", label: "전체" }, ...PREF_ITEMS.map((item) => ({ value: item.key, label: item.label }))];

export const REAPPLY_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "재요청만" },
];

export const REJOIN_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "재가입만" },
];

export const TICKETS_FILTER = [
  { value: "all",  label: "전체" },
  { value: "has",  label: "있음" },
  { value: "none", label: "없음" },
];

export const JOINED_FILTER = [
  { value: "all", label: "전체" },
  { value: "7",   label: "7일 안" },
  { value: "30",  label: "30일 안" },
  { value: "90",  label: "90일 안" },
];

export const LOGIN_FILTER = [
  { value: "all",      label: "전체" },
  { value: "today",    label: "오늘" },
  { value: "7",        label: "7일 안" },
  { value: "30",       label: "30일 안" },
  { value: "inactive", label: "30일 넘게 안 함" },
];

export const RISK_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "정지 예정" },
  { value: "exempt", label: "자동 정지 면제" },
];

/** 빠른 필터(자주 쓰는 조건). 상세 필터와 같은 주소 값을 켜고 끈다. */
export const QUICK_FILTERS: QuickFilter[] = [
  { name: "status",  value: MEMBER_STATUS.PENDING, label: "심사 대기",       icon: "hourglass" },
  { name: "status",  value: MEMBER_STATUS.SUSPENDED, label: "정지",        icon: "user-off" },
  { name: "gender",  value: GENDER.MALE,           label: "남자",            icon: "gender-male" },
  { name: "gender",  value: GENDER.FEMALE,         label: "여자",            icon: "gender-female" },
  { name: "reapply", value: "yes",                 label: "재승인 요청",     icon: "refresh" },
  { name: "intro",   value: "needed",              label: "소개 필요",       icon: "heart-handshake" },
  { name: "hold",    value: "held",                label: "매칭권 미구매",   icon: "ticket-off" },
  { name: "risk",    value: "yes",                 label: "정지 예정",       icon: "alarm" },
  { name: "picked",  value: "no",                  label: "선호 조건 저장 전", icon: "list-check" },
];


export const GENDER_FILTER = [{ value: "all", label: "전체" }, ...GENDER_OPTIONS.map((g) => ({ value: g.value, label: g.label }))];
export const REGION_FILTER = [{ value: "all", label: "전체" }, ...REGION_OPTIONS.map((r) => ({ value: r, label: r }))];
