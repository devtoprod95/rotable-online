import { DETAIL_PLATFORMS, feeText, type DetailOption, type DetailPlatform } from "@/features/marketing/domain/detail-page";
import { FIRST_COME } from "@/features/marketing/domain/open-event-limit";
import { trackedUrl } from "@/features/marketing/domain/traffic-source";
import { OPEN_EVENT } from "@/features/payment/domain/payment";
import { PREF_ITEMS } from "@/features/member/domain/pref-items";
import { PRODUCTION_URL } from "@/features/site/domain/site";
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
export function buildChatGuide({ platform, url: baseUrl, year, limit = null, lifetimePrice }: { platform: DetailPlatform; url: string; year: number; limit?: number | null; lifetimePrice: number }): string {
  const url   = trackedUrl(baseUrl, platform); // 주소 끝에 ?src=플랫폼 을 붙여 유입 경로를 센다
  const info  = DETAIL_PLATFORMS[platform];
  const fixed = info.fixedFee;
  const fee   = fixed ? lifetimePrice : 0; // 정액 플랫폼의 참가비 = 평생소개권 가격(DB ticket_plans.price)
  const label = feeText(fee);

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
export function buildInviteMessage({ platform, url: baseUrl, free = true, limit = null, options = [], lifetimePrice }: { platform: DetailPlatform; url: string; free?: boolean; limit?: number | null; options?: readonly DetailOption[]; lifetimePrice: number }): string {
  const url   = trackedUrl(baseUrl, platform); // 주소 끝에 ?src=플랫폼 을 붙여 유입 경로를 센다
  const info  = DETAIL_PLATFORMS[platform];
  const fixed = info.fixedFee;
  const fee   = fixed ? lifetimePrice : 0; // 정액 플랫폼의 참가비 = 평생소개권 가격(DB ticket_plans.price)
  const label = feeText(fee);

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
    ...(info.linkInIntro ? ["👉 클럽에 가입하시면 클럽 소개글 하단 '온라인 소개'에서 안내 주소를 확인하실 수 있어요. 가입 후 편하게 들러 보세요!"] : [`👉 ${url}`]),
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

/**
 * 소개글: 플랫폼 클럽 소개란에 붙이는 문구. 오프라인 로테이션 소개팅(와인파티·1:1)과 온라인 소개를 함께 알린다.
 * 플랫폼·주소·가격에 따라 달라지지 않아 인자가 없다.
 * 사실은 오프라인 rotable 의 행사 상세 안내(admin/rotation/_detailSample)를 따른다: 와인파티 결과는 다음 날 오전 9시, 1:1 은 종료 후 10분 이내.
 * 온라인은 확정된 흐름(선호 조건 소개 → 서로 OK → 연결)만 쓰고 매칭권·결제는 적지 않는다.
 */
/** 오프라인 로테이블의 1:1 소개팅 사용법·체험 페이지. 소개글에서 1:1 설명 아래에 붙인다. */
const SOLO_USAGE_URL = "https://rotable.kr/public/usage/solo";

export function buildClubIntro(): string {
  return [
    "✅ 마음에 드는 분을 최대 3명까지 골라요, 투표는 100% 비밀",
    "✅ 서로 선택하면 매칭 성사",
    "✅ 종이·설문 없이 스마트폰 터치 몇 번이면 끝",
    "✅ 선릉역 근처, 남녀 화장실 분리",
    "✅ 운영진이 직접 신분·직업을 확인하고 승인해요",
    "✅ 온라인 소개도 운영진이 직접 연결해 드려요",
    "",
    "🍷 어떤 사람은 몇 마디만 나눠도 느낌이 와요",
    "로테이블은 자리를 옮겨 가며 여러 분과 차례로 이야기하고, 그중 마음에 남은 분을 고르는 소개팅이에요.",
    "",
    "-----------------------------------",
    "",
    "💜 로테이블만의 장점 💜",
    "",
    "📱 글 쓸 필요 없는 스마트폰 진행",
    "종이도 설문도 없어요. 안내에 따라 터치 몇 번이면 끝나요.",
    "상대 정보는 폰에서 다시 볼 수 있어서 '그분 누구였지?' 할 일이 없어요.",
    "",
    "🤫 100% 비밀 투표",
    "내가 누구를 골랐는지는 서로 선택한 경우에만 알려져요.",
    "마음에 드는 분은 최대 3명까지, 종료 전까지 고치실 수 있어요.",
    "",
    "💬 어색하지 않게 시작해요",
    "대화 주제를 드리고, 와인파티는 미니게임도 있어요.",
    "혼자 오시는 분이 대부분이라 편하게 오셔도 돼요.",
    "",
    "👔 신분·직업을 확인해요",
    "남성분은 신분증과 재직 확인 서류(명함·사원증·재직증명서 중 하나), 여성분은 신분증을 확인해요.",
    "서로 안심하고 만날 수 있어요.",
    "",
    "-----------------------------------",
    "",
    "🥂 와인파티",
    "테이블에 둘러앉아 함께 대화해요.",
    "와인과 핑거푸드는 무제한이에요. 술을 못 드셔도 음료가 준비돼 있어요.",
    "🎉 2차는 자율 참석, 추가 비용 없어요.",
    "💘 결과는 다음 날 오전 9시에 발표돼요.",
    "",
    "💬 1:1 소개팅",
    "한 분씩 마주 앉아 차례로 이야기해요. 다과와 음료를 드려요.",
    "🔮 MBTI 케미 점수는 재미로 볼 수 있어요.",
    "💘 전원 퇴실하면 10분 안에 결과가 나와요.",
    "💌 매칭이 안 되어도 나를 선택한 분의 연락처는 받을 수 있어요.",
    "☕ 서로 마음이 맞으면 애프터도 바로 가능해요.",
    "👉 사용법 보기·체험해 보기",
    SOLO_USAGE_URL,
    "",
    "📱 온라인 소개",
    "내가 정한 선호 조건에 맞는 분을 소개받아요.",
    "서로 OK 하면 두 분을 이어 드려요.",
    "운영진이 직접 소개하니까 믿고 만나셔도 돼요.",
    "👉 온라인 로테이션 소개 보기",
    PRODUCTION_URL + "?=munto",
    "",
    "-----------------------------------",
    "",
    "📍 장소",
    "- 선릉역 근처 (전용 주차 공간은 없어요, 대중교통을 이용해 주세요)",
    "",
    "🎒 준비물",
    "- 남자: 신분증 + 재직 확인 서류",
    "- 여자: 신분증",
    "- 넉넉히 충전된 휴대폰 (모든 진행이 스마트폰으로 이뤄져요)",
    "",
    "-----------------------------------",
    "",
    "💥 최소 인원이 모이지 않아 취소되면 참가비를 전액 환불해 드려요.",
    "💥 시작 10분 이상 늦으면 입장이 제한될 수 있어요.",
    "💥 직업·신분을 속이거나 비매너 행동을 하면 환불 없이 퇴장될 수 있어요.",
    "💥 개인정보는 매칭 결과 외에는 절대 공개하지 않아요.",
    "",
    "-----------------------------------",
    "",
    "👉 진행 순서",
    "",
    "1️⃣ 입장해서 스마트폰으로 안내를 따라와요.",
    "2️⃣ 자리에 앉아 상대와 대화해요.",
    "3️⃣ 시간이 되면 자리를 옮겨 다음 분을 만나요.",
    "4️⃣ 마음에 드는 분을 폰에서 골라요. (최대 3명)",
    "5️⃣ 서로 선택하면 매칭 성사, 결과를 확인해요.",
    "",
    "#로테이션소개팅 #온라인소개팅 #와인파티 #소개팅",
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
