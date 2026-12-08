import { DETAIL_PLATFORMS, type DetailPlatform } from "@/features/marketing/domain/detail-page";
import { OPEN_EVENT } from "@/features/payment/domain/payment";
import { OPENING_NOTICE } from "@/features/introduction/domain/opening-notice";
import { GENDER, GENDER_OPTIONS, JOIN_MIN_HEIGHT, REGION_OPTIONS, joinBirthYearText, type Gender } from "@/features/member/domain/member-options";

/**
 * 판매 플랫폼(프립·문토) 채팅방에서 회원에게 보내는 안내 멘트. 플랫폼마다 인사 문구가 다르다.
 * 구성: 인사 → 안내 사이트(강조) → 가입 조건 → 소개가 늦어질 수 있다는 안내 → 추가 문의는 메시지로.
 * 숫자·조건은 서비스의 원본 상수를 읽는다(가입 조건·이벤트 구성·참가비·오픈 초기 안내).
 * 문구는 관리자 화면(채팅방 안내 멘트)에서 고친 뒤 복사해 쓴다. 저장하지 않는다.
 */
export function buildChatGuide({ platform, url, year }: { platform: DetailPlatform; url: string; year: number }): string {
  const info  = DETAIL_PLATFORMS[platform];
  const fixed = info.fixedPrice !== null;
  const fee   = info.fixedPrice ?? 0;
  const label = fee % 10_000 === 0 ? `${fee / 10_000}만원` : `${fee.toLocaleString("ko-KR")}원`;

  const join = [GENDER.MALE, GENDER.FEMALE].map((gender) => {
    const name   = GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? "";
    const height = JOIN_MIN_HEIGHT[gender];

    return `· ${name}: ${joinBirthYearText(gender, year)}${height ? `, 키 ${height}cm 이상` : ""}`;
  });

  const greeting = fixed
    ? [
      "안녕하세요 😊 로테이블입니다.",
      `${info.name}에서 ${OPEN_EVENT.reason}에 참여해 주셔서 감사합니다!`,
      `참가비 ${label} 한 번으로 ${OPEN_EVENT.package}까지 이용하실 수 있어요.`,
    ]
    : [
      "안녕하세요 😊 로테이블입니다.",
      `${info.name}에서 이용권을 구매해 주셔서 감사합니다!`,
      `구매하신 이용권은 확인 후 운영진이 직접 넣어 드려요. 지금은 ${OPEN_EVENT.reason}(${OPEN_EVENT.period})도 함께 진행 중이에요.`,
    ];

  const lines = [
    ...greeting,
    "",
    "━━━━━━━━━━━━━━",
    "📌 안내 사이트 (꼭 확인해 주세요!)",
    `👉 ${url}`,
    "━━━━━━━━━━━━━━",
    "",
    "📋 가입 조건",
    "· 미혼(결혼 경험 없음)",
    ...join,
    `· ${REGION_OPTIONS.join(", ")} 거주`,
    "",
    `⏳ ${OPENING_NOTICE.title}`,
    OPENING_NOTICE.body,
    "",
    "더 궁금한 점은 메시지 남겨 주세요 😊",
  ];

  return lines.join("\n");
}

/**
 * 초대 멘트: 아직 가입하지 않은 분께 먼저 보내는 권유 메시지(채팅방 안내 멘트와 다르다). 플랫폼마다 문구가 다르고, 받는 분 성별에 따라 한 줄이 다르다.
 * 플랫폼은 외부 경로 안내를 금지하므로 주소를 적지 않고, "프로필을 눌러 상품을 확인"하도록 안내한다(rotable 초대 멘트와 같다).
 * 톤: 운영자가 직접 보내는 담백한 권유체 + 핵심 정보 + 가벼운 마무리.
 */
export function buildInviteMessage({ platform, gender }: { platform: DetailPlatform; gender: Gender }): string {
  const info  = DETAIL_PLATFORMS[platform];
  const fixed = info.fixedPrice !== null;
  const fee   = info.fixedPrice ?? 0;
  const label = fee % 10_000 === 0 ? `${fee / 10_000}만원` : `${fee.toLocaleString("ko-KR")}원`;

  const offer = fixed
    ? `이번 ${OPEN_EVENT.reason}(${OPEN_EVENT.period})로 참가비 ${label} 한 번에 ${OPEN_EVENT.package}까지 이용하실 수 있어요.`
    : `지금 ${OPEN_EVENT.reason}(${OPEN_EVENT.period})도 진행 중이에요. ${OPEN_EVENT.offer}이고, 대상 회원은 가입 승인 시 지급해 드려요.`;

  const forYou = gender === GENDER.FEMALE
    ? "운영진이 사진과 프로필을 한 분씩 확인하고, 서로 원할 때만 연락처가 공개돼서 안심하고 이용하실 수 있어요."
    : "운영진이 조건에 맞는 분을 직접 골라 소개해 드려서, 직접 찾고 고르는 시간을 줄일 수 있어요.";

  const lines = [
    "안녕하세요 😊 로테이블입니다.",
    "오프라인에서 1:1 로테이션 소개팅과 와인파티를 운영해 온 로테이블이 이번에 온라인 소개팅을 열었어요.",
    "",
    `진지하게 만날 분을 찾고 계신다면 ${gender === GENDER.FEMALE ? "여성" : "남성"}분께도 조심스럽게 소개드리고 싶어 연락드려요 💌`,
    offer,
    "",
    "✔ 운영진이 가입 심사부터 소개까지 직접 해요",
    "✔ 꼭 지키고 싶은 조건(중요 조건)에 맞는 분을 먼저 소개해요",
    "✔ 서로 매칭을 희망할 때만 연락처가 공개돼요",
    forYou,
    "",
    `⏳ ${OPENING_NOTICE.title}`,
    OPENING_NOTICE.body,
    "",
    `제 프로필을 눌러 ${info.name}의 온라인 소개팅 상품을 한 번 둘러봐 주세요 👀`,
    "궁금한 점은 메시지로 편하게 물어봐 주세요!",
  ];

  return lines.join("\n");
}
