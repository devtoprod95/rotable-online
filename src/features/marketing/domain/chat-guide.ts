import { DETAIL_PLATFORMS, feeText, type DetailOption, type DetailPlatform } from "@/features/marketing/domain/detail-page";
import { FIRST_COME } from "@/features/marketing/domain/open-event-limit";
import { trackedUrl } from "@/features/marketing/domain/traffic-source";
import { OPEN_EVENT } from "@/features/payment/domain/payment";
import { PREF_ITEMS } from "@/features/member/domain/pref-items";
import { OPENING_NOTICE } from "@/features/introduction/domain/opening-notice";
import { GENDER, GENDER_OPTIONS, JOIN_MIN_HEIGHT, REGION_OPTIONS, joinBirthYearText } from "@/features/member/domain/member-options";

/**
 * 판매·초대 플랫폼(프립·문토·네이버) 채팅방에서 회원에게 보내는 안내 멘트. 플랫폼마다 인사 문구가 다르다.
 * 구성: 인사 → 안내 사이트(강조) → 가입 조건 → 소개가 늦어질 수 있다는 안내 → 추가 문의는 메시지로.
 * 구매한 플랫폼(프립, 무료 아님): 구매한 분께 ① 미회원이면 안내 사이트에서 가입 ② 리뷰 작성 후 스크린샷 인증 ③ 확인 뒤 구매한 상품을 운영진이 넣어 주는 순서를 안내한다.
 * 무료 이벤트 플랫폼(freeEvent, 문토·네이버): 오픈 기간 이벤트 상품 중 하나를 무료로 주고, 사이트에서 가입한 뒤 원하는 상품을 말하면 운영진이 무료로 넣어 준다고 밝힌다.
 * 안내 사이트 주소에는 플랫폼 이름의 ?src= 가 자동으로 붙는다(유입 경로 추적, traffic-source.ts).
 * 숫자·조건은 서비스의 원본 상수를 읽는다(가입 조건·이벤트 구성·참가비·오픈 초기 안내).
 * 문구는 관리자 화면(채팅방 안내 멘트)에서 고친 뒤 복사해 쓴다. 저장하지 않는다.
 */
export function buildChatGuide({ platform, url: baseUrl, year, limit = null }: { platform: DetailPlatform; url: string; year: number; limit?: number | null }): string {
  const url   = trackedUrl(baseUrl, platform); // 주소 끝에 ?src=플랫폼 을 붙여 유입 경로를 센다
  const info  = DETAIL_PLATFORMS[platform];
  const fixed = info.fixedPrice !== null;
  const fee   = info.fixedPrice ?? 0;
  const label = fee % 10_000 === 0 ? `${fee / 10_000}만원` : `${fee.toLocaleString("ko-KR")}원`;

  const join = [GENDER.MALE, GENDER.FEMALE].map((gender) => {
    const name   = GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? "";
    const height = JOIN_MIN_HEIGHT[gender];

    return `· ${name}: ${joinBirthYearText(gender, year)}${height ? `, 키 ${height}cm 이상` : ""}`;
  });

  const greeting = info.freeEvent
    ? [
      "안녕하세요 😊 로테이블입니다.",
      `${info.name}에서 신청해 주셔서 감사합니다!`,
      "",
      `🎁 ${OPEN_EVENT.title}로 아래 중 하나를 무료로 드려요`,
      ...freeEventLines(),
    ]
    : fixed
    ? [
      "안녕하세요 😊 로테이블입니다.",
      `${info.name}에서 ${OPEN_EVENT.title}(${OPEN_EVENT.planName})에 참여해 주셔서 감사합니다!`,
      `참가비 ${label} 한 번으로 ${OPEN_EVENT.package}까지 이용하실 수 있어요. 매칭권은 서로 매칭 희망이 된 뒤 따로 안내해 드려요.`,
    ]
    : [
      "안녕하세요 😊 로테이블입니다.",
      `${info.name}에서 구매해 주셔서 감사합니다!`,
      "",
      "🧾 구매하신 상품은 아래 순서로 넣어 드려요",
      "1️⃣ 아직 회원이 아니시면 아래 안내 사이트에서 가입해 주세요",
      `2️⃣ ${info.name}에 리뷰를 작성하신 뒤, 스크린샷을 이 채팅방으로 보내 주세요`,
      "3️⃣ 확인되면 구매하신 상품을 운영진이 직접 넣어 드려요",
    ];

  const lines = [
    ...greeting,
    ...(limit === null ? [] : ["", FIRST_COME.line(limit)]),
    "",
    "━━━━━━━━━━━━━━",
    "📌 안내 사이트 (꼭 확인해 주세요!)",
    `👉 ${url}`,
    ...(info.freeEvent ? [`✅ 사이트에서 가입하신 뒤, ${claimWhere(info)}원하시는 혜택(1번 또는 2번)을 말씀해 주세요.`, "   확인 후 운영진이 무료로 넣어 드려요!"] : []),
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
 * 초대 멘트: 아직 가입하지 않은 분께 먼저 보내는 권유 메시지(채팅방 안내 멘트와 다르다). 플랫폼마다 문구가 다르고, 성별 구분 없이 같은 문구를 쓴다.
 * 안내 사이트 주소(채팅방 안내 멘트와 같은 주소)를 넣어 먼저 둘러볼 수 있게 한다. 자세한 안내는 운영자가 따로 보낸다.
 * 톤: 운영자가 직접 보내는 담백한 권유체 + 핵심 정보 + 가벼운 마무리. 공감 질문으로 시작하고, 이용자가 얻는 것(사진·외적 조건 확인, 세부 선호 조건 선택, 한 번에 결정)을 장점으로 든다. 정지·암호화·매칭권 반환 같은 운영 규칙은 홍보 멘트에 넣지 않는다. 오픈 초기 소개 지연 안내(OPENING_NOTICE)는 넣지 않는다(채팅방 안내 멘트에는 있다).
 * limit(선착순 인원, 환경변수 OPEN_EVENT_LIMIT)가 있으면 혜택 바로 아래에 한정 문구를, 안내 사이트 앞에 마감 전 가입을 권하는 문구를 넣는다. 없으면 넣지 않는다.
 */
export function buildInviteMessage({ platform, url: baseUrl, free = true, limit = null, options = [] }: { platform: DetailPlatform; url: string; free?: boolean; limit?: number | null; options?: readonly DetailOption[] }): string {
  const url   = trackedUrl(baseUrl, platform); // 주소 끝에 ?src=플랫폼 을 붙여 유입 경로를 센다
  const info  = DETAIL_PLATFORMS[platform];
  const fixed = info.fixedPrice !== null;
  const fee   = info.fixedPrice ?? 0;
  const label = fee % 10_000 === 0 ? `${fee / 10_000}만원` : `${fee.toLocaleString("ko-KR")}원`;

  // free(무료 타입, 무료 이벤트 플랫폼은 늘 무료): 오픈 기간 이벤트 상품 중 하나를 무료로 준다고 안내한다. 구성은 OPEN_EVENT.items 를 그대로 읽는다.
  const isFree = free || info.freeEvent;
  const offer  = isFree
    ? [`🎁 이번 ${OPEN_EVENT.title}(${OPEN_EVENT.period})로 아래 중 하나를 무료로 드려요.`, ...freeEventLines()].join("\n")
    : fixed
    ? `이번 ${OPEN_EVENT.title}(${OPEN_EVENT.period})로 참가비 ${label} 한 번에 ${OPEN_EVENT.planName}(${OPEN_EVENT.package})을 이용하실 수 있어요.`
    : [`🎁 이번 ${OPEN_EVENT.title}(${OPEN_EVENT.period})로 아래 중 하나를 선택하실 수 있어요.`, ...paidEventLines(options)].join("\n");

  const lines = [
    "안녕하세요 😊 로테이블입니다.",
    "오프라인에서 1:1 로테이션 소개팅과 와인파티를 운영해 온 로테이블이 이번에 온라인 소개팅을 열었어요.",
    "",
    "혹시 이런 경험 있으셨나요? 💭",
    "· 만나기 전에 사진과 조건부터 편하게 확인하고 싶으셨다면",
    "· 나이·키·직업처럼 따지게 되는 조건을 일일이 걸러 내기 번거로우셨다면",
    "· 지인 소개도, 로테이션 소개팅에 나가는 것도 이제는 부담스럽고 소개해 줄 사람도 마땅히 없으시다면",
    "",
    `그래서 운영진이 직접 소개하는 방식으로 만들었어요. 진지하게 만날 분을 찾고 계신다면 조심스럽게 소개드리고 싶어 연락드려요 💌`,
    offer,
    ...(limit === null ? [] : [FIRST_COME.line(limit)]),
    "",
    "✔ 얼굴 사진과 스타일 사진을 먼저 보고, 첫인상과 분위기를 확인해요",
    `✔ ${PREF_ITEMS.map((item) => item.label).join("·")}까지 ${PREF_ITEMS.length}가지 세부 조건 중 꼭 지키고 싶은 것만 골라 두면, 그 조건에 모두 맞는 분만 소개해요`,
    "✔ 소개받은 분의 사진과 프로필을 보고, 버튼 하나로 '매칭 희망' 또는 '패스'를 정해요",
    "✔ 서로 마음이 맞을 때만 연락처가 공개돼서 부담 없이 시작할 수 있어요",
    "✔ 가입 심사부터 소개까지 운영진이 직접 해요",
    "",
    "━━━━━━━━━━━━━━",
    ...(limit === null ? [] : [`⏰ ${FIRST_COME.action(limit)}`, ""]),
    "📌 안내 사이트 (먼저 둘러보세요!)",
    `👉 ${url}`,
    ...(info.inviteNote === null ? [] : [info.inviteNote]),
    ...(isFree
      ? [`✅ 가입하신 뒤 ${claimWhere(info)}원하시는 혜택(1번 또는 2번)을 말씀해 주시면 무료로 넣어 드려요!`]
      : fixed
      ? []
      : [`✅ ${info.name}에서 원하시는 혜택(1번 또는 2번)을 구매하신 뒤 가입해 주시면,`, "   확인 후 운영진이 직접 넣어 드려요!"]),
    "━━━━━━━━━━━━━━",
  ];

  return lines.join("\n");
}

/**
 * 접수 멘트: 가입을 마친 분께 오픈채팅방에 남길 내용을 한 번에 알리는 메시지. 채팅방에서 하나씩 물어보지 않고 처음부터 접수 항목을 안내한다.
 * 회원가입 완료 모달(SignupDoneModal)이 보여 주는 항목(가입한 플랫폼·성함·이벤트 상품)과 같다. 플랫폼에 따라 달라지지 않아 플랫폼을 받지 않는다.
 * 상품 목록은 서비스의 원본(OPEN_EVENT.items)을 읽는다. 상품이 들어간 뒤에는 선호 조건을 선택해야 소개가 시작된다.
 */
export function buildClaimMessage(): string {
  const platforms = Object.values(DETAIL_PLATFORMS).map((p) => p.name).join("·");

  return [
    "안녕하세요 😊 로테이블입니다.",
    "가입해 주셔서 감사합니다!",
    "",
    "📝 아래 3가지를 이 채팅방에 남겨 주세요",
    `① 가입한 플랫폼 (${platforms})`,
    "② 성함",
    "③ 이벤트 상품 (아래 번호로 알려 주세요)",
    "",
    `🎁 ${OPEN_EVENT.title} 상품`,
    ...freeEventLines(),
    "",
    "확인되면 운영진이 상품을 넣어 드려요.",
    "",
    "✅ 이후 진행 순서",
    "1️⃣ 운영진이 가입을 승인하면 사이트에서 선호 조건을 골라 주세요. 선호 조건을 고르시면 소개가 시작돼요.",
    "2️⃣ 소개가 도착하면 알림으로 알려 드려요. 알림을 받으시려면 사이트를 [홈 화면에 추가]해 주세요. (앱을 따로 다운로드하는 게 아니에요. 아이폰은 홈 화면에 추가해야 알림을 받을 수 있어요)",
    "",
    "더 궁금한 점은 메시지 남겨 주세요 😊",
  ].join("\n");
}

/** 혜택을 말할 곳 문구("오픈채팅방에 "). 장소를 밝히지 않는 플랫폼은 빈 문자열. */
const claimWhere = (info: (typeof DETAIL_PLATFORMS)[DetailPlatform]): string => (info.claimIn === null ? "" : `${info.claimIn}에 `);

const numberMark = (i: number): string => (i === 0 ? "1️⃣" : i === 1 ? "2️⃣" : `${i + 1}.`);

/** 무료로 주는 오픈 기간 이벤트 상품 목록(번호 · 이름 · 한 줄 구성). 두 멘트가 같이 쓴다. */
function freeEventLines(): string[] {
  return OPEN_EVENT.items.map((item, i) => `${numberMark(i)} ${item.name}: ${item.short}`);
}

/**
 * 무료가 아닌 플랫폼(프립)의 오픈 기간 이벤트 상품 목록. 무료 목록(freeEventLines)과 같은 모양에 그 플랫폼의 판매가를 괄호로 붙인다.
 * 한 줄 구성은 서비스의 원본(OPEN_EVENT.items)을 읽고, 가격은 그 플랫폼 상품 옵션(options 의 event 그룹, 같은 순서. 가격 원본은 DB marketing_platform_prices)을 읽는다.
 */
function paidEventLines(all: readonly DetailOption[]): string[] {
  const options = all.filter((o) => o.group === "event");

  return OPEN_EVENT.items.map((item, i) => `${numberMark(i)} ${item.name}${options[i] ? ` (${feeText(options[i].price)})` : ""}: ${item.short}`);
}
