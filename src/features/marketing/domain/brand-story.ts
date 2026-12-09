import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_RETURN_NOTICE } from "@/features/payment/domain/match-ticket";
import { NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { LIMITS, PROFILE_TEXT_FIELDS } from "@/features/member/domain/member-options";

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
 * 근거: 중요 조건 충족 확인(introduction-rules.ts), 기한 자동 확인·정지와 매칭권 자동 반환(system/server/scheduler.ts),
 * 신분증·직업 증명은 운영진만 보기, 공개 항목 직접 선택(profile-visibility.ts).
 */
export const OWN_STRENGTHS = [
  { icon: "users-group",    title: "소개팅 운영 전문 운영진이 직접 골라요", body: "오프라인 로테이션 소개팅과 와인파티에서 참가자를 직접 맞이해 온 운영진이 사진·소개 글·조건을 하나하나 읽고 어울리는 분을 골라요. 중요 조건은 시스템이 한 번 더 확인해 빠짐없이 맞춰요." },
  { icon: "code",           title: "직접 개발해서 빠르게 고쳐요",           body: "로테이블이 서비스를 직접 만들고 운영해요. 불편한 점이나 필요한 기능이 생기면 기다릴 필요 없이 바로 고치고 더해요." },
  { icon: "lock-check",     title: "개인정보는 암호화해서 지켜요",          body: "개인정보는 모두 암호화되고, 특히 민감정보는 이중 암호화해 저장해요. 신분증과 직업 증명은 운영진만 보고, 학력·연봉 같은 항목은 내가 공개할지 직접 정해요." },
  { icon: "settings-check", title: "빈틈없이 자동으로 챙겨요",              body: "답하기·매칭권 기한은 시스템이 자동으로 확인하고, 상대 때문에 연결되지 못하면 매칭권을 자동으로 돌려드려요. 새 소개와 매칭 소식은 알림으로 바로 알려 드려요." },
] as const;

/**
 * 비교표: 다른 만남 방식과 로테이블. 업체 이름·정확한 금액은 쓰지 않고 일반적인 방식만 적는다(로테이블 칸은 실제 규칙).
 * startFee = 가장 싼 상품의 가격 표기(예: "2,500원").
 */
export function compareRows(startFee: string, fixed: boolean) {
  return [
    { label: "비용",      agency: "수백만 원대 가입비", app: "무료 + 유료 결제",      ours: `${startFee}부터` },
    { label: "소개 방식", agency: "커플매니저 상담",    app: "직접 넘겨 보며 고르기", ours: "오프라인 운영진이 직접" },
    { label: "가입 심사", agency: "서류 심사",          app: "간단한 본인 인증",      ours: fixed ? "사진·소개 글 직접 심사" : "신분증·직업 증명 확인" },
    { label: "조건 반영", agency: "상담으로 전달",      app: "검색 필터",             ours: "중요 조건은 반드시 충족" },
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
