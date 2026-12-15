import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_RETURN_NOTICE } from "@/features/payment/domain/match-ticket";
import { NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { GENDER, GENDER_OPTIONS, JOIN_MIN_HEIGHT, LIMITS, PROFILE_TEXT_FIELDS, REGION_OPTIONS, WITHDRAWAL_KEEP_YEARS, type Gender } from "@/features/member/domain/member-options";

/**
 * 로테이블을 알리는 문구의 단일 저장소: 운영진 소개, 로테이블만의 강점, 다른 만남 방식과의 비교, 가입 심사 단계, 매너 관리.
 * 랜딩(/)과 판매 플랫폼 상세페이지(DetailPageArtwork)가 같이 쓴다. 실제로 하는 것만 적고, 실적 숫자·후기는 지어내지 않는다.
 * fixed = 정액 참가비 플랫폼(문토). 가입 서류(신분증·직업 증명)를 그림에 밝히지 않는 판이라 심사 단계·문구가 조금 다르다.
 */

/**
 * 운영진 소개(CREW ROTABLE): 소개팅 운영 전문가로 소개한다. 이름·경력 숫자는 받은 것이 없어 넣지 않는다.
 * 현장 운영(오프라인 행사) → 가입 심사·소개 → 서비스 개발까지 같은 운영진이 맡는다.
 */
export const CREW = [
  { icon: "confetti",      title: "현장을 운영해 온 소개팅 전문가", body: "1:1 로테이션 소개팅과 와인파티를 직접 기획하고 진행하며, 어떤 만남이 잘 이어지는지 현장에서 봐 왔어요." },
  { icon: "user-search",   title: "한 분씩 읽고 고르는 소개",       body: "사진과 소개 글, 원하는 조건을 운영진이 직접 읽고, 두 분이 잘 맞을지 따져 본 뒤에 소개해요." },
  { icon: "device-laptop", title: "서비스까지 직접 만든 운영진",     body: "온라인 소개 서비스도 운영진이 직접 개발했어요. 현장에서 느낀 불편을 그대로 고쳐 담았어요." },
] as const;

/**
 * 로테이블만의 강점: 소개팅 운영을 해 온 운영진이 고르고, 서비스도 로테이블이 직접 개발했다.
 * 근거: 선호 조건 충족 확인(introduction-rules.ts), 기한 자동 확인·정지와 매칭권 자동 반환(system/server/scheduler.ts),
 * 신분증·직업 증명은 운영진만 보기, 공개 항목 직접 선택(profile-visibility.ts).
 */
export const OWN_STRENGTHS = [
  { icon: "users-group",    title: "소개팅 운영 전문 운영진이 직접 골라요", body: "오프라인 로테이션 소개팅과 와인파티에서 참가자를 직접 맞이해 온 운영진이 사진·소개 글·조건을 하나하나 읽고 어울리는 분을 골라요. 선호 조건은 시스템이 한 번 더 확인해 빠짐없이 맞춰요." },
  { icon: "code",           title: "직접 개발해서 빠르게 고쳐요",           body: "로테이블이 서비스를 직접 만들고 운영해요. 불편한 점이나 필요한 기능이 생기면 기다릴 필요 없이 바로 고치고 더해요." },
  { icon: "lock-check",     title: "개인정보는 암호화해서 지켜요",          body: "개인정보는 모두 암호화되고, 특히 민감정보는 이중 암호화해 저장해요. 신분증과 직업 증명은 운영진만 보고, 학력·연봉 같은 항목은 내가 공개할지 직접 정해요." },
  { icon: "settings-check", title: "빈틈없이 자동으로 챙겨요",              body: "답하기·매칭권 기한은 시스템이 자동으로 확인하고, 상대 때문에 연결되지 못하면 매칭권을 자동으로 돌려드려요. 새 소개와 매칭 소식은 알림으로 바로 알려 드려요." },
] as const;

/**
 * 비교표: 다른 만남 방식과 로테이블. 업체 이름·정확한 금액은 쓰지 않고 일반적인 방식만 적는다(로테이블 칸은 실제 규칙).
 * startFee = 가장 싼 상품의 가격 표기(예: "1만원").
 */
export const COMPARE_COST_LABEL = "비용"; // 비교표의 비용 줄. 랜딩은 이 줄의 로테이블 칸을 DB 가격으로 따로 그린다

export function compareRows(startFee: string, fixed: boolean) {
  return [
    { label: COMPARE_COST_LABEL,      agency: "수백만 원대 가입비", app: "무료 + 유료 결제",      ours: `${startFee}부터` },
    { label: "소개 방식", agency: "커플매니저 상담",    app: "직접 넘겨 보며 고르기", ours: "오프라인 운영진이 직접" },
    { label: "가입 심사", agency: "서류 심사",          app: "간단한 본인 인증",      ours: fixed ? "사진·소개 글 직접 심사" : "신분증·직업 증명 확인" },
    { label: "조건 반영", agency: "상담으로 전달",      app: "검색 필터",             ours: "선호 조건은 반드시 충족" },
    { label: "연락처",    agency: "매니저를 거쳐",      app: "대화하다 직접",         ours: "서로 원할 때만 공개" },
    { label: "기다림",    agency: "일정 조율",          app: "답장을 기약 없이",      ours: `${NO_REPLY_DAYS}일 안에 답하는 규칙` },
  ];
}

/** 비교표 아래에 밝히는 말. */
export const COMPARE_NOTE = "일반적인 이용 방식을 비교한 것이며, 서비스마다 다를 수 있어요.";

/** 가입 심사 단계(OUR STANDARDS). 운영진이 실제로 확인하는 것만 적는다(가입 화면·관리자 심사 화면과 같은 항목). */
export function standardSteps(fixed: boolean) {
  return [
    { title: "사진 확인",    body: `얼굴이 잘 보이는 사진 ${LIMITS.FACE_PHOTO_COUNT}장과 스타일 사진으로 본인인지, 과하게 꾸미지 않았는지 봐요` },
    { title: "소개 글 확인", body: `${PROFILE_TEXT_FIELDS.map((f) => f.short).join("·")}을 읽고, 성의 없는 글은 승인하지 않아요` },
    ...(fixed
      ? [{ title: "가입 조건 확인", body: "미혼 여부와 나이·키·거주 지역 조건을 확인해요" }]
      : [
        { title: "신분증 확인",    body: "신분증으로 이름과 나이가 맞는지 확인해요(주민등록번호 뒷자리·주소는 가려서)" },
        { title: "직업 증명 확인", body: "명함·재직 증명서·사원증으로 적은 직업이 맞는지 확인해요" },
      ]),
  ];
}

/** 매너 관리: 실제로 동작하는 응답 기한·정지 규칙(introduction-rules.ts, match-ticket.ts)과 연락처 보호. */
export function mannerRules(fixed: boolean) {
  return [
    { icon: "clock-x",       title: "답하지 않으면 정지",           body: `매칭 희망을 받고 ${NO_REPLY_DAYS}일 동안 답하지 않으면 이용이 정지돼요` },
    { icon: "ticket-off",    title: "약속을 미루면 정지",           body: `서로 매칭 희망 후 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권이 ${fixed ? "확인되지" : "구매되지"} 않으면 이용이 정지돼요` },
    { icon: "user-x",        title: "거짓 정보는 이용 제한",        body: "사실과 다른 정보가 확인되거나 본인 귀책이 있으면 이용이 제한되고 탈퇴 처리될 수 있어요" },
    { icon: "lock",          title: "연락처는 마지막에",            body: "두 분 모두 매칭을 희망하고 매칭권이 확인된 뒤에만 휴대폰 번호가 공개돼요" },
    { icon: "arrow-back-up", title: "연결되지 못하면 매칭권 반환", body: MATCH_TICKET_RETURN_NOTICE },
  ];
}

/**
 * 쉽고 깔끔한 이용(EASY): 화면·과정이 단순하다는 장점. 실제 화면 기준(버튼 하나로 답하기, 홈 한 화면 현황, 앱 설치 없이 홈 화면 추가·알림).
 */
export const EASY_POINTS = [
  { icon: "hand-click",      title: "버튼 하나로 마음 표현",      body: "소개받은 분의 프로필을 보고 '매칭 희망' 또는 '패스' 중 하나만 누르면 돼요. 길게 대화를 이어 가며 눈치 볼 필요가 없어요." },
  { icon: "layout-dashboard", title: "한 화면에 정리된 현황",      body: "받은 소개, 나를 선택한 분, 서로 매칭 희망까지 홈 한 화면에서 숫자로 보여 드려요. 무엇을 해야 할지 헤매지 않아요." },
  { icon: "adjustments-check", title: "조건은 한 번만 정해요",       body: "선호 조건을 한 번 골라 두면 운영진이 그 조건에 맞는 분을 찾아 소개해요. 매번 검색하고 넘겨 보지 않아도 돼요." },
  { icon: "device-mobile",   title: "앱 설치 없이 앱처럼",        body: "따로 앱을 받지 않아도 휴대폰 홈 화면에 추가하면 앱처럼 열리고, 새 소개와 매칭 소식을 알림으로 받아요." },
] as const;

/**
 * 걱정과 답. a = [앞, 강조, 뒤](강조 부분은 굵게 보여 준다). 랜딩과 상세페이지가 같이 쓴다.
 */
export const WORRIES: { q: string; a: [string, string, string] }[] = [
  { q: "온라인 소개팅, 믿을 수 있을까?",           a: ["오프라인 소개팅을 운영하는 ", "운영진이 사진과 소개 글을 한 분씩 직접 심사", "해요. 승인된 회원끼리만 소개돼요."] },
  { q: "내 조건과 다른 분이 소개되진 않을까?",     a: ["회원님이 고른 ", "선호 조건을 모두 충족하는 분만", " 소개해요. 하나라도 맞지 않는 분은 소개 후보에서 빠져요."] },
  { q: "내 연락처가 먼저 알려지진 않을까?",       a: ["", "두 분 모두 매칭을 희망하고 매칭권이 확인된 뒤에만", " 휴대폰 번호를 공개해요."] },
  { q: "답 없는 상대를 계속 기다리게 되진 않을까?", a: ["매칭 희망을 받으면 ", `${NO_REPLY_DAYS}일 안에 답하는 규칙`, "이 있어요. 기다림 없이 다음 만남으로 이어져요."] },
];

/** 오프라인에서 지켜 온 기준 → 온라인. */
export const BRIDGE = [
  { offline: "현장에서 참가자를 한 분씩 맞이해요",        online: "가입한 분의 사진과 소개 글을 운영진이 한 분씩 심사해요" },
  { offline: "진행자가 대화가 잘 이어지도록 챙겨요",      online: "운영진이 두 분의 프로필과 조건을 보고 직접 골라 소개해요" },
  { offline: "서로 선택해야만 매칭이 성사돼요",            online: "두 분 모두 매칭을 희망해야만 다음 단계로 이어져요" },
  { offline: "매너를 지키지 않으면 다시 참여할 수 없어요", online: "응답 기한과 이용 정지 규칙으로 성실한 회원만 남아요" },
] as const;

/**
 * 가입 조건(남녀). 원본은 JOIN_AGE·JOIN_MIN_HEIGHT·REGION_OPTIONS(가입 화면·가입 API 가 같은 값으로 확인한다).
 * ageText: 나이 표기. 상세페이지는 출생연도(joinBirthYearText, 그림을 만드는 해 기준), 랜딩은 나이(joinAgeText).
 */
export function joinPeople(ageText: (gender: Gender) => string) {
  return [GENDER.MALE, GENDER.FEMALE].map((gender) => ({
    gender,
    label: GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? "",
    rules: [
      "미혼(결혼 경험 없음)",
      ageText(gender),
      ...(JOIN_MIN_HEIGHT[gender] ? [`키 ${JOIN_MIN_HEIGHT[gender]}cm 이상`] : []),
      `${REGION_OPTIONS.join(", ")} 거주`,
    ],
  }));
}

/** 가입할 때 준비할 것. */
export const JOIN_DOCS = [
  { icon: "camera",    title: `얼굴 사진 ${LIMITS.FACE_PHOTO_COUNT}장 + 스타일 사진 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장`, body: "본인 얼굴이 잘 보이는 사진과 평소 모습을 보여 주는 사진" },
  { icon: "id",        title: "신분증 1장",                                                                                body: "본인 확인용. 사진·이름·생년월일만 보이는 사진" },
  { icon: "briefcase", title: "직업 증명 1장",                                                                             body: "명함, 재직 증명서, 사원증 등" },
  { icon: "writing",   title: "나를 소개하는 글 세 가지",                                                                  body: `${PROFILE_TEXT_FIELDS.map((f) => f.short).join(" · ")} 각각 ${LIMITS.TEXT_MIN}자 이상` },
];

/** 신분증·직업 증명 안내 한 줄. */
export const DOCS_PRIVATE_NOTE = "신분증과 직업 증명은 운영진만 확인하고, 다른 회원에게는 보이지 않아요.";

/**
 * 개인정보 보호 안내. 서비스에 실제로 구현된 것만, 회원 입장에서 와닿는 말로 적는다(없는 조치는 쓰지 않는다).
 * 근거: HTTPS·비밀번호 scrypt 해시·HttpOnly/Secure 세션 쿠키·로그인 실패 잠금(auth/server), 항목별 동의 기록(member_consents),
 *       탈퇴 시 삭제와 분리 보관(WITHDRAWAL_KEEP_YEARS, docs/product/suspend-withdraw.md).
 */
export function privacyItems(fixed: boolean) {
  return [
    { icon: "lock-check", title: "암호화 통신과 안전한 로그인",                     body: "접속 내용은 암호화돼서 중간에 새어 나가지 않아요. 비밀번호는 운영진도 알 수 없게 저장하고, 누군가 내 계정에 들어오려고 비밀번호를 계속 틀리면 잠시 로그인을 막아요." },
    { icon: "file-check", title: "항목별 동의와 동의 기록",                         body: "개인정보 수집, 민감정보, 상대에게 내 프로필을 보여 주는 것까지 항목마다 따로 읽고 동의하게 해요. 어떤 안내문에 언제 동의했는지도 기록해 둬요." },
    { icon: "trash",      title: `탈퇴하면 삭제, 분쟁 확인용만 ${WITHDRAWAL_KEEP_YEARS}년`, body: `마음이 바뀌어 탈퇴하면 프로필과 사진은 삭제돼요. ${fixed ? "분쟁이 생겼을 때" : "결제나 환불 분쟁이 생겼을 때"} 확인할 이름과 휴대폰 번호만 법에 따라 따로 떼어 ${WITHDRAWAL_KEEP_YEARS}년 보관하고, 기간이 지나면 자동으로 지워요.` },
  ];
}

/** 선호 조건 구역의 맺음말. */
export const PREF_STORY = {
  ok:      "고른 선호 조건을 모두 충족하는 분만 소개해요",
  caption: "지인에게 말하기 망설여지는 조건도 괜찮아요. 솔직하게 적을수록 더 잘 맞는 분을 소개해요.",
};

/** 소개권이 끝나도 나를 선택한 분은 계속 온다(소개 횟수 제한이 있는 소개권에만 해당). body = [앞, 강조, 뒤]. */
export const KEEP_CHOSEN = {
  tag:   "소개권이 끝나도",
  title: "나를 선택한 분은 계속 알려 드려요",
  body:  ["소개를 모두 받은 뒤에도 다른 회원이 나를 매칭 희망하면 바로 알려 드려요. 마음이 맞으면 ", "소개권 없이 매칭권만으로", " 만남을 이어 갈 수 있어요."] as [string, string, string],
};

/** 유의사항 중 어디서나 같은 것(가입 조건·심사). 플랫폼·매칭권 안내는 쓰는 곳에서 덧붙인다. */
export function commonNotices(fixed: boolean) {
  return [
    "미혼(결혼 경험 없음)인 분만 가입할 수 있어요. 사실과 다른 것이 확인되면 이용이 정지되고 탈퇴 처리될 수 있어요.",
    `가입 조건(나이·키·거주 지역)은 해마다 기준 연도에 맞춰 바뀌어요. ${fixed ? "참여" : "가입"} 전에 꼭 확인해 주세요.`,
    "운영진 심사 후 승인된 분만 이용할 수 있어요.",
  ];
}
