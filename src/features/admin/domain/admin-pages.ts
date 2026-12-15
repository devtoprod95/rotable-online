/**
 * 관리자 권한 항목과 메뉴. 단일 저장소.
 * DB(admin_role_pages)에는 "역할이 어느 항목을 허용하는가"만 저장하고, 항목의 목록·이름은 여기서만 정한다.
 * 새 관리자 기능을 만들면 항목을 여기에 추가하고, 최고관리자가 권한 화면에서 역할에 허용한다.
 *
 * - GRANTABLE: 역할에 허용/불허를 정할 수 있는 항목.
 * - 관리자·권한 관리 화면은 최고관리자 전용이다(권한을 바꿀 수 있는 사람이 스스로 권한을 키우지 못하게).
 * - 역할 이름이 SUPER_ROLE(superAdmin) 인 역할은 모든 항목을 가진다.
 */

export const SUPER_ROLE = "superAdmin";

export const ADMIN_PAGE = {
  MEMBERS:        "members",
  MEMBER_APPROVE: "members.approve",
  MEMBER_EDIT:    "members.edit",
  INTRODUCE:      "members.introduce",
  PAYMENTS:       "payments",
} as const;

export type AdminPageKey = (typeof ADMIN_PAGE)[keyof typeof ADMIN_PAGE];

export const GRANTABLE_PAGES: { key: AdminPageKey; label: string; description: string }[] = [
  { key: ADMIN_PAGE.MEMBERS,        label: "회원 관리", description: "회원 목록·상세(사진 포함)를 볼 수 있어요." },
  { key: ADMIN_PAGE.MEMBER_APPROVE, label: "승인 · 승인 거절", description: "심사 대기 회원을 승인하거나, 사유를 적어 거절해요. 회원 관리와 함께 허용해야 해요." },
  { key: ADMIN_PAGE.MEMBER_EDIT,    label: "회원 정보 수정", description: "회원의 프로필과 선호 조건을 고쳐 저장해요. 회원 관리와 함께 허용해야 해요." },
  { key: ADMIN_PAGE.INTRODUCE,      label: "소개 관리", description: "회원 상세에서 소개권의 남은 소개 수만큼 상대를 소개하고, 소개·매칭 이력을 봐요. 회원 관리와 함께 허용해야 해요." },
  { key: ADMIN_PAGE.PAYMENTS,       label: "결제 관리 · 설정", description: "주문 내역과 매출을 보고, 매칭권을 환불 처리하며, 소개권·매칭권 가격과 입금 계좌·프립 링크를 설정하고, 오픈채팅에서 구매를 확인한 회원에게 소개권·매칭권·선호 조건 추가를 받은 금액·결제수단과 함께 직접 지급해요." },
];

export const isGrantablePage = (value: string): value is AdminPageKey =>
  GRANTABLE_PAGES.some((page) => page.key === value);

/**
 * 왼쪽 메뉴(Tabler 아이콘 이름은 `ti-` 뒤 부분). 2뎁스까지: href 가 없고 children 이 있으면 묶음 메뉴다.
 * page 가 있으면 그 항목을 허용받은 관리자에게만, superOnly 는 최고관리자에게만 보인다.
 */
export interface AdminMenuItem {
  label:      string;
  icon:       string;
  href?:      string;
  page?:      AdminPageKey;
  superOnly?: true;
  section?:   string; // 최상위 항목만. 사이드바에서 이 이름의 구분 제목 아래에 묶어 보여 준다(같은 이름이 이어지면 한 묶음)
  children?:  AdminMenuItem[];
}

export const ADMIN_MENU: AdminMenuItem[] = [
  // section 이 없는 항목은 사이드바에서 대시보드 바로 아래에 제목 없이 붙는다.
  { label: "서버 대시보드", icon: "server-2", href: "/admin/server", superOnly: true },
  { section: "회원 · 소개", label: "회원 관리",   icon: "users",           href: "/admin/members",       page: ADMIN_PAGE.MEMBERS },
  { section: "회원 · 소개", label: "소개 이력",   icon: "heart-handshake", href: "/admin/introductions", page: ADMIN_PAGE.INTRODUCE },
  { section: "회원 · 소개", label: "탈퇴 회원",   icon: "user-off",        href: "/admin/withdrawals",   superOnly: true }, // 분리 보관(결제·분쟁 확인용)
  { section: "결제",        label: "결제 관리",   icon: "credit-card",     href: "/admin/payments",      page: ADMIN_PAGE.PAYMENTS },
  { section: "결제",        label: "매출",        icon: "chart-line",      href: "/admin/sales",         page: ADMIN_PAGE.PAYMENTS },
  { section: "결제",        label: "환불 · 반환", icon: "receipt-refund",  href: "/admin/refunds",       page: ADMIN_PAGE.PAYMENTS },
  { section: "운영", label: "추천 설정",         icon: "arrows-sort", href: "/admin/recommend",   page: ADMIN_PAGE.INTRODUCE }, // 보기는 소개 권한, 고치기는 최고관리자
  { section: "운영", label: "푸시 보내기", icon: "send", href: "/admin/push-messages", superOnly: true }, // 회원에게 직접 쓴 알림 보내기 · 읽음 확인
  {
    section:   "운영",
    label:     "홍보",
    icon:      "speakerphone",
    superOnly: true,
    children:  [
      { label: "상세페이지 만들기", icon: "photo-down", href: "/admin/detail-page", superOnly: true }, // 프립·문토 상세페이지 이미지
      { label: "안내·초대 멘트",    icon: "message-2",  href: "/admin/chat-guide",  superOnly: true }, // 프립·문토·네이버 채팅방 안내 멘트와 초대 멘트
      { label: "홍보 피드", icon: "photo-heart", href: "/admin/feed", superOnly: true }, // 플랫폼에 올릴 1080×1080 피드 이미지와 글
      { label: "오프라인 주소 설정", icon: "map-pin",    href: "/admin/marketing",   superOnly: true }, // 회원 화면의 오프라인 홍보 링크
    ],
  },
  { section: "운영", label: "운영 정책 안내", icon: "book-2", href: "/admin/policy" }, // 모든 관리자
  { section: "기타", label: "유입 경로",      icon: "chart-bar",     href: "/admin/traffic",     superOnly: true }, // 안내 링크(?src=)별 접속·가입·결제 수
  { section: "기타", label: "관리자 앱 설치",    icon: "device-mobile", href: "/admin/app-setup" },   // 모든 관리자(PWA 설치·알림 켜기)
  {
    section:   "시스템",
    label:     "기술",
    icon:      "code",
    superOnly: true,
    children:  [
      { label: "구조 안내",     icon: "sitemap",  href: "/admin/architecture", superOnly: true },
      { label: "코드 따라가기", icon: "route",    href: "/admin/code-tour",    superOnly: true },
      { label: "Prisma 사용법", icon: "database", href: "/admin/prisma",       superOnly: true },
    ],
  },
  {
    section:   "시스템",
    label:     "관리자",
    icon:      "user-cog",
    superOnly: true,
    children:  [
      { label: "관리자 목록", icon: "users-group", href: "/admin/admins", superOnly: true },
      { label: "권한",        icon: "shield-lock", href: "/admin/roles",  superOnly: true },
    ],
  },
];

/** 이 관리자에게 보이는 메뉴만 남긴다. 자식이 모두 사라진 묶음 메뉴도 뺀다. 판정은 canAccess 와 같은 규칙. */
export function visibleMenu(menu: AdminMenuItem[], can: { isSuper: boolean; pages: ReadonlySet<string> }): AdminMenuItem[] {
  return menu.flatMap((item) => {
    if (item.superOnly ? !can.isSuper : item.page !== undefined && !can.isSuper && !can.pages.has(item.page)) {
      return [];
    }

    if (item.children === undefined) {
      return [item];
    }

    const children = visibleMenu(item.children, can);

    return children.length > 0 ? [{ ...item, children }] : [];
  });
}

/** 링크가 있는 메뉴(잎)만 평평하게. */
export const menuLeaves = (menu: AdminMenuItem[]): AdminMenuItem[] =>
  menu.flatMap((item) => (item.children ? menuLeaves(item.children) : [item]));

export const ADMIN_LIMITS = {
  USERNAME_MIN:  4,
  USERNAME_MAX:  30,
  NAME_MAX:      30,
  ROLE_NAME_MAX: 30,
  PASSWORD_MIN:  8,
  PASSWORD_MAX:  64,
} as const;

/** 관리자 비밀번호 규칙(rotable 과 같다): 8자 이상, 영문·숫자·특수문자를 모두 포함. 맞으면 null. */
export function adminPasswordError(password: string): string | null {
  if (password.length < ADMIN_LIMITS.PASSWORD_MIN || password.length > ADMIN_LIMITS.PASSWORD_MAX) {
    return `비밀번호는 ${ADMIN_LIMITS.PASSWORD_MIN}~${ADMIN_LIMITS.PASSWORD_MAX}자로 정해 주세요.`;
  }

  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password) || !/[^a-zA-Z0-9]/.test(password)) {
    return "비밀번호는 영문, 숫자, 특수문자를 모두 포함해 주세요.";
  }

  return null;
}
