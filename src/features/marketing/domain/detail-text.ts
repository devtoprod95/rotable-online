import { MAX_INTRODUCE, NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { OPEN_EVENT, REFUND_POLICY_TEXT } from "@/features/payment/domain/payment";
import { MATCH_TICKET_DEADLINE_DAYS } from "@/features/payment/domain/match-ticket";
import { GENDER, GENDER_OPTIONS, JOIN_MIN_HEIGHT, REGION_OPTIONS, joinBirthYearText } from "@/features/member/domain/member-options";
import { DETAIL_PLATFORMS, feeText, hasFreeEvent, type DetailOption, type DetailPlatform } from "@/features/marketing/domain/detail-page";

/**
 * 상세페이지에 붙여 넣는 글. 글로만 올리는 플랫폼(문토·네이버)은 이 글이 상세페이지 전부이고, 이미지로 올리는 프립은 이미지와 함께 올린다.
 * 프립은 HTML 을 못 쓰고 이미지 속 글자는 검색에 잡히지 않아, 검색어(온라인 소개팅·로테이션 소개팅)·가격·환불·조건을 글로도 적는다.
 * 프립 가격은 DB 값(options)을 읽는다. 아래는 글 플랫폼 기준 설명. 관리자 상세페이지 화면에서 고친 뒤 복사해 붙여 넣는다(저장하지 않는다).
 * 문토 신청자에게는 오픈 기간 이벤트 상품(OPEN_EVENT.items) 중 하나를 무료로 주고, 가입 방법·혜택 받는 법은 신청 후 운영진이 따로 안내한다.
 * 다른 플랫폼 글의 흐름(추천 대상 → 차별점 → 진행 방법 → 참여 조건 → 사양 → 질문)을 따르되, 참여 인원 같은 실적 숫자나 하지 않는 일은 쓰지 않는다.
 * 플랫폼이 외부 경로 안내를 금지하므로 사이트 주소·오픈채팅은 넣지 않는다. 숫자·조건은 서비스 원본 상수를 읽는다.
 */
export function buildDetailText({ platform, year, options }: { platform: DetailPlatform; year: number; options: DetailOption[] }): string {
  const name = DETAIL_PLATFORMS[platform].name;
  const join = [GENDER.MALE, GENDER.FEMALE].map((gender) => {
    const label  = GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? "";
    const height = JOIN_MIN_HEIGHT[gender];

    return `· ${label} ${joinBirthYearText(gender, year)}${height ? ` · 키 ${height}cm 이상` : ""}`;
  });

  // 오픈 기간 이벤트 상품(택1). 문토 신청자에게는 이 중 하나를 무료로 준다(이름의 원본은 OPEN_EVENT.items).
  const [lifetime, basic] = OPEN_EVENT.items;
  const free              = DETAIL_PLATFORMS[platform].freeEvent;
  const freeChoice        = free || hasFreeEvent(options);

  // 판매 플랫폼(프립)의 가격표. 옵션 이름·구성은 코드(FRIP_OPTION_DEFS), 가격은 DB 값(options)을 읽는다. 정가가 있으면 함께 적는다.
  const priceLine = (o: DetailOption) => [`· ${o.name} ${feeText(o.price)}${o.list !== null ? ` (정가 ${feeText(o.list)})` : ""}`, `   └ ${o.body}`];
  const sale = [
    `🎁 ${OPEN_EVENT.title} (${OPEN_EVENT.period}) 아래 중 하나를 ${freeChoice ? "무료로 " : ""}골라요`,
    ...options.filter((o) => o.group === "event").flatMap(priceLine),
    "",
    "🎟 소개권·옵션 (필요한 만큼 골라요)",
    ...options.filter((o) => o.group !== "event").flatMap(priceLine),
    "👉 신청하시면 운영진이 직접 연락해 가입 방법과 이용 안내를 전해 드려요.",
  ];

  // 무료 혜택을 주는 플랫폼(문토·네이버)과 판매 플랫폼(프립)은 혜택·구매 안내와 첫 질문만 다르다. 나머지 문구는 같이 쓴다.
  const benefit = free
    ? [
        `🎁 ${name} 신청자 무료 혜택 (${OPEN_EVENT.period})`,
        "아래 중 하나를 골라 무료로 받아요!",
        `1️⃣ ${lifetime.name}: ${lifetime.short}`,
        `2️⃣ ${basic.name}: ${basic.short}`,
        "👉 신청 후 운영진이 따로 연락해 가입 방법과 혜택 받는 법을 안내해 드려요.",
      ]
    : sale;

  const firstFaq = freeChoice
    ? ["Q. 정말 무료인가요?", `A. 네! ${OPEN_EVENT.period}으로 ${name} 신청자에게 ${lifetime.name} 또는 ${basic.name} 중 하나를 무료로 드려요. 한 계정에 한 번이에요.`]
    : ["Q. 신청하면 바로 소개받나요?", "A. 신청을 확인한 운영진이 직접 연락드려요. 안내에 따라 프로필을 등록하면 심사 후 소개가 시작돼요."];

  const refundFaq = free
    ? []
    : ["Q. 환불은 되나요?", `A. ${REFUND_POLICY_TEXT}`, "Q. 매칭권은 언제 필요한가요?", `A. 서로 매칭을 희망하면 보유한 매칭권을 써요. 없다면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 구매해 주세요. 연결되지 못하면 쓴 매칭권은 돌려드려요.`];

  if (DETAIL_PLATFORMS[platform].femaleFocus) {
    return buildFemaleFocusText({ name, year, join });
  }

  return [
    "✨ 로테이블 온라인 | 운영진이 직접 고르는 온라인 소개팅 ✨",
    "오프라인 1:1 로테이션 소개팅·와인파티를 운영해 온 로테이블이",
    "선호 조건에 맞는 분을 한 분씩 직접 골라 소개해 드려요 💌",
    "",
    ...benefit,
    "",
    "🌟 이런 분께 추천해요",
    "✔ 데이팅 앱은 가볍고, 결혼정보회사는 부담스러운 분",
    "✔ 내 정보가 아무에게나 보이는 게 불안한 분",
    "✔ 키·나이·지역·흡연처럼 꼭 지키고 싶은 조건이 있는 분",
    "✔ 답 없는 상대를 기다리느라 지친 분",
    "✔ 검증된 사람을 사람이 직접 골라 주길 원하는 분",
    "",
    "💎 로테이블만의 강점",
    "👥 소개팅 운영 전문가가 직접 골라요",
    "   └ 오프라인 행사를 기획·진행해 온 운영진이 사진·소개 글·조건을 하나하나 읽고 소개해요",
    "🎯 포기할 수 없는 조건은 빠짐없이",
    "   └ 꼭 지킬 조건(선호 조건)을 모두 충족하는 분만 소개하고, 시스템이 한 번 더 확인해요",
    "🛡️ 가입부터 꼼꼼한 심사",
    "   └ 사진·소개 글·신분증·직업 증명을 운영진이 한 분씩 확인해요",
    "🔒 내 정보는 꼭 필요한 사람에게만",
    "   └ 프로필은 소개받은 분에게만, 연락처는 서로 원할 때만 공개. 학력·연봉 공개도 내가 정해요",
    `⏰ 기다림 없는 응답 규칙`,
    `   └ 매칭 희망에는 ${NO_REPLY_DAYS}일 안에 답해야 하고, 연결되지 못하면 매칭권은 자동으로 돌려드려요`,
    "🛠️ 서비스까지 운영진이 직접 개발",
    "   └ 불편한 점은 바로 고치고, 기한·알림은 시스템이 빈틈없이 챙겨요",
    "📱 앱 설치 없이 휴대폰으로",
    "   └ 웹에서 바로 쓰고, 새 소개와 매칭 소식은 알림으로 받아요",
    "",
    "📝 진행 방법",
    `1️⃣ ${name}에서 신청 → 운영진이 직접 연락`,
    "2️⃣ 프로필 등록 → 운영진 심사",
    "3️⃣ 꼭 지킬 조건 고르기",
    `4️⃣ 조건에 맞는 분을 한 번에 최대 ${MAX_INTRODUCE}명씩 소개`,
    "5️⃣ 서로 매칭 희망 → 연락처 공개 → 1:1 만남",
    "",
    `💖 참여 조건 (${year}년 기준)`,
    "· 미혼(결혼 경험 없음)",
    ...join,
    `· ${REGION_OPTIONS.join("·")} 거주`,
    "",
    "🚫 이런 분은 정중히 사양해요",
    "· 사실과 다른 정보로 가입하는 분",
    "· 약속과 답장 기한을 지키지 않는 분",
    "· 예의와 매너가 부족한 분",
    "",
    "📌 자주 묻는 질문",
    ...firstFaq,
    ...refundFaq,
    "Q. 평생소개권은 정말 계속 소개받나요?",
    `A. 네. 소개 횟수 제한 없이, 조건에 맞는 분이 있을 때마다 운영진이 계속 소개해요. 매칭권은 포함되지 않아 서로 매칭 희망이 되면 따로 안내해 드려요.`,
    "Q. 내 정보는 누구에게 보이나요?",
    "A. 운영진이 소개한 분에게만 프로필이 보이고, 휴대폰 번호는 두 분 모두 매칭을 희망했을 때만 공개돼요.",
    "Q. 소개는 언제부터 받나요?",
    "A. 심사가 끝나면 시작돼요. 오픈 초기라 함께할 회원을 모으고 있어 소개가 조금 늦어질 수 있어요.",
    "",
    "🔎 이런 소개팅을 찾고 계셨다면",
    "· 온라인 소개팅: 앱 설치 없이 휴대폰으로, 운영진이 직접 고른 분을 소개받아요",
    "· 로테이션 소개팅: 오프라인 로테이션 소개팅·와인파티를 운영해 온 로테이블이 만들었어요",
    "· 직장인 소개팅·진지한 만남: 신분증·직업 증명을 확인한 미혼 회원만 소개해요",
    `· 서울·경기·인천 소개팅: 키·나이·지역·흡연 같은 선호 조건에 맞는 분을 한 번에 최대 ${MAX_INTRODUCE}명씩 소개해요`,
    "· 안전한 소개팅: 연락처는 서로 매칭을 희망했을 때만 공개해요",
    "",
    "✨ 로테이블에서 진지한 인연을 시작해 보세요 ✨",
    "",
    "#온라인소개팅 #로테이션소개팅 #소개팅 #직장인소개팅 #서울소개팅 #경기소개팅 #인천소개팅 #선호조건소개팅 #진지한만남 #로테이블 #로테이블온라인",
  ].join("\n");
}

/**
 * 여성 회원을 우선 모집하는 글(문토). 읽기 쉽게 짧은 줄로, 안심(심사·정보 보호)과 기대(무료 혜택·설레는 진행)를 앞에 둔다.
 * 숫자·조건은 서비스 원본 상수를 읽고, 참여 인원 같은 실적 숫자나 하지 않는 일은 쓰지 않는다. 혜택은 신청 후 운영진이 가입 승인 뒤 직접 지급한다.
 */
function buildFemaleFocusText({ name, year, join }: { name: string; year: number; join: string[] }): string {
  const [lifetime, basic] = OPEN_EVENT.items;
  const tickets          = OPEN_EVENT.femaleMatchTickets;

  return [
    "💗 로테이블 온라인 | 여성 회원 우선 모집 💗",
    "운영진이 직접 고른 분만, 안전하게 소개해 드려요",
    "오프라인 1:1 로테이션 소개팅·와인파티를 운영해 온 로테이블이 만든 온라인 소개팅이에요 💌",
    "",
    `🎁 ${name} 신청자 무료 혜택 (${OPEN_EVENT.period})`,
    "남녀 모두, 아래 중 하나를 골라 무료로 받아요!",
    `1️⃣ ${lifetime.name}: ${lifetime.short}`,
    `2️⃣ ${basic.name}: ${basic.short}`,
    `💗 여성 회원은 여기에 매칭권 ${tickets}장을 더 드려요!`,
    "   └ 서로 마음이 통했을 때 연락처를 여는 이용권이에요",
    "👉 신청 후 운영진이 따로 연락해 가입 방법과 혜택 받는 법을 안내해 드려요. 혜택은 가입 승인 뒤 지급돼요.",
    "",
    "🌸 이런 분께 추천해요",
    "✔ 수많은 사람 속에서 고르는 데 지친 분",
    "✔ 원치 않는 연락이 올까 걱정되는 분",
    "✔ 나이·키·지역·흡연처럼 꼭 지키고 싶은 조건이 있는 분",
    "✔ 가볍지 않은 진지한 만남을 기다리는 분",
    "",
    "🛡️ 안심하고 시작할 수 있어요",
    "· 가입 심사: 사진·소개 글·신분증·직업 증명을 운영진이 한 분씩 확인해요",
    "· 내 정보는 소개받은 분에게만 보여요. 학력·연봉 공개 여부도 내가 정해요",
    "· 연락처는 서로 매칭을 희망했을 때만 공개돼요",
    "· 마음에 들지 않으면 패스 한 번으로 끝나요",
    `· 매칭 희망에는 ${NO_REPLY_DAYS}일 안에 답해야 해요. 연결되지 못하면 매칭권은 자동으로 돌려드려요`,
    "",
    "💞 이렇게 설레는 만남이 시작돼요",
    `1️⃣ ${name}에서 신청 → 운영진이 따로 연락`,
    "2️⃣ 프로필 등록 → 운영진 심사",
    "3️⃣ 꼭 지킬 조건 고르기",
    `4️⃣ 조건에 맞는 분을 한 번에 최대 ${MAX_INTRODUCE}명씩 소개`,
    "5️⃣ 서로 매칭 희망 → 연락처 공개 → 1:1 만남",
    "",
    `💖 참여 조건 (${year}년 기준)`,
    "· 미혼(결혼 경험 없음)",
    ...join,
    `· ${REGION_OPTIONS.join("·")} 거주`,
    "",
    "🚫 이런 분은 정중히 사양해요",
    "· 사실과 다른 정보로 가입하는 분",
    "· 약속과 답장 기한을 지키지 않는 분",
    "· 예의와 매너가 부족한 분",
    "",
    "📌 자주 묻는 질문",
    "Q. 정말 무료인가요?",
    `A. 네! ${OPEN_EVENT.period}으로 ${name} 신청자 모두에게 ${lifetime.name} 또는 ${basic.name} 중 하나를 무료로 드려요. 여성 회원은 여기에 매칭권 ${tickets}장을 더 드려요. 한 계정에 한 번이에요.`,
    "Q. 내 정보는 누구에게 보이나요?",
    "A. 운영진이 소개한 분에게만 프로필이 보이고, 휴대폰 번호는 두 분 모두 매칭을 희망했을 때만 공개돼요.",
    "Q. 소개는 언제부터 받나요?",
    "A. 심사가 끝나고 선호 조건을 저장하면 시작돼요. 오픈 초기라 함께할 회원을 모으고 있어 소개가 조금 늦어질 수 있어요.",
    "",
    "🔎 이런 소개팅을 찾고 계셨다면",
    "· 온라인 소개팅: 앱 설치 없이 휴대폰으로, 운영진이 직접 고른 분을 소개받아요",
    "· 로테이션 소개팅: 오프라인 로테이션 소개팅·와인파티를 운영해 온 로테이블이 만들었어요",
    "· 안전한 소개팅: 연락처는 서로 매칭을 희망했을 때만 공개해요",
    "",
    "✨ 설레는 인연, 안심하고 시작해 보세요 ✨",
    "",
    "#온라인소개팅 #로테이션소개팅 #소개팅 #여성회원모집 #서울소개팅 #경기소개팅 #인천소개팅 #진지한만남 #로테이블 #로테이블온라인",
  ].join("\n");
}
