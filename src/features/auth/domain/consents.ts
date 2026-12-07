import { REFUND_POLICY_TEXT } from "@/features/payment/domain/payment";

/**
 * 회원가입 동의 항목과 안내문. 가입 화면(표시)과 서버 검증·저장(member_consents)이 같은 정의를 쓴다.
 * 근거: 개인정보 보호법 제15조(수집·이용 동의 시 목적·항목·보유기간·거부권 고지), 제17조(제3자 제공),
 *       제22조(동의 사항을 구분해 각각 동의), 제23조(민감정보 별도 동의).
 * 안내문을 바꾸면 CONSENT_VERSION 을 올린다. 회원이 어떤 버전에 동의했는지는 member_consents.version 에 남는다.
 * 법률 검토 전 초안이다. 공개 화면(/terms, /privacy, src/features/site/domain/legal.ts)도 이 정의를 그대로 읽는다. 운영 전 전문가 검토를 받는다.
 */
export const CONSENT_VERSION = "2026-12-07.4"; // 수집 항목에 신분증·직업 증명 사진 추가(가입 심사용). 앞부분 날짜가 약관·개인정보처리방침 화면의 시행일이다

export const CONSENT_KIND = {
  AGE:         "age_over_19",
  SINGLE:      "single",      // 미혼(결혼 경험 없음) 확인. 가입 조건 JOIN_AGE 와 함께 member-options.ts 참고
  TERMS:       "terms",
  PRIVACY:     "privacy_collect",
  SENSITIVE:   "sensitive_info",
  PROFILE_OUT: "profile_to_match",
} as const;

export type ConsentKind = (typeof CONSENT_KIND)[keyof typeof CONSENT_KIND];

export interface ConsentItem {
  kind:     ConsentKind;
  title:    string;
  required: boolean;
  body:     { label: string; text: string }[] | null; // null 이면 펼쳐 볼 안내문 없음
}

const REFUSAL = "동의를 거부할 수 있습니다. 다만 필수 항목이므로 동의하지 않으면 회원가입과 소개 서비스를 이용할 수 없습니다.";

export const CONSENT_ITEMS: ConsentItem[] = [
  {
    kind:     CONSENT_KIND.AGE,
    title:    "만 19세 이상입니다",
    required: true,
    body:     null,
  },
  {
    kind:     CONSENT_KIND.SINGLE,
    title:    "미혼이며 결혼한 적이 없습니다",
    required: true,
    body:     [{ label: "가입 조건", text: "로테이블 온라인은 미혼(결혼 경험 없음)인 분만 가입할 수 있습니다. 결혼 중이거나 이혼·사별 등 결혼 경험이 있으면 가입할 수 없으며, 사실과 다른 것이 확인되면 이용이 정지되고 탈퇴 처리될 수 있습니다." }],
  },
  {
    kind:     CONSENT_KIND.TERMS,
    title:    "서비스 이용약관 동의",
    required: true,
    body: [
      { label: "서비스 내용", text: "회원이 등록한 프로필과 선호 조건을 바탕으로 운영자가 이성 회원을 소개하고, 양쪽이 모두 동의하면 매칭권 구매 후 서로의 연락처를 공개해 만남을 연결합니다." },
      { label: "회원의 의무", text: "본인의 실제 정보와 사진만 등록해야 합니다. 타인의 사진·정보 도용, 허위 정보 등록, 다른 회원 정보의 외부 유출·캡처 공유, 영리·종교 권유 목적의 이용은 금지되며 이용이 제한될 수 있습니다." },
      { label: "가입 심사", text: "운영자는 모든 가입 정보를 직접 검토해 승인합니다. 얼굴 정면이 확인되지 않는 사진, 본인이 아닌 사진이나 사실과 다른 정보, 성의 없거나 부실한 소개 글은 가입이 거절될 수 있으며, 거절 사유를 안내합니다." },
      { label: "이용 제한", text: "위 의무를 어긴 회원의 이용을 정지하거나 탈퇴 처리할 수 있습니다." },
      { label: "결제·환불", text: `매칭권을 구매했는데 상대가 정해진 기한 안에 구매하지 않거나 이용 정지·탈퇴로 연결되지 못하면, 구매한 매칭권은 사용하지 않은 것으로 보아 자동으로 돌려드립니다. ${REFUND_POLICY_TEXT} 귀책사유가 회원에게 있으면 이유를 불문하고 서비스 이용이 제한됩니다. 자세한 내용은 결제 화면에서 안내합니다.` },
    ],
  },
  {
    kind:     CONSENT_KIND.PRIVACY,
    title:    "개인정보 수집·이용 동의",
    required: true,
    body: [
      { label: "수집 목적", text: "회원 식별 및 로그인, 가입 심사(본인·직업 확인), 선호 조건에 맞는 이성 소개, 매칭 진행 안내, 문의 응대, 부정 이용 방지" },
      { label: "수집 항목", text: "휴대폰 번호, 비밀번호(암호화 저장), 성함, 성별, 출생연도, 키, 직업, 거주지(시·도, 구·동), MBTI, 흡연 여부, 음주 빈도, 취미, 학력, 연봉 구간, 자산 규모 구간, 자차·자가 여부, 소개 글(성격 및 연애관, 매력포인트, 만나고 싶은 분), 선호 조건(나이·키·지역·흡연·음주·종교·학력·연봉·자산·자차·자가), 얼굴 사진 2장, 스타일 사진 2~4장, 신분증 사진 1장(주민등록번호 뒷자리·주소는 가린 것)과 직업 증명 사진 1장(가입 심사용, 운영진만 확인). 서비스 이용 과정에서 로그인 기록과 접속 정보(쿠키)가 자동으로 생성·수집됩니다." },
      { label: "보유·이용 기간", text: "회원 탈퇴 시까지 보유하며, 탈퇴하면 지체 없이 파기합니다. 단, 관계 법령에 따라 보관이 필요한 정보는 해당 기간 동안 보관합니다(전자상거래법: 대금 결제 및 재화 등의 공급 기록 5년, 소비자 불만 또는 분쟁 처리 기록 3년 / 통신비밀보호법: 접속 기록 3개월)." },
      { label: "동의 거부 권리", text: REFUSAL },
    ],
  },
  {
    kind:     CONSENT_KIND.SENSITIVE,
    title:    "민감정보(종교) 처리 동의",
    required: true,
    body: [
      { label: "처리 목적", text: "선호 조건(종교)에 맞는 이성 소개" },
      { label: "처리 항목", text: "본인의 종교, 상대에게 바라는 종교" },
      { label: "보유·이용 기간", text: "회원 탈퇴 시까지 (탈퇴 시 지체 없이 파기)" },
      { label: "동의 거부 권리", text: "종교는 개인정보 보호법상 민감정보(사상·신념)에 해당할 수 있어 다른 항목과 구분해 별도로 동의를 받습니다. " + REFUSAL },
    ],
  },
  {
    kind:     CONSENT_KIND.PROFILE_OUT,
    title:    "소개 상대에게 프로필 제공 동의",
    required: true,
    body: [
      { label: "제공받는 자", text: "운영자가 회원에게 소개한 이성 회원" },
      { label: "제공 목적", text: "소개받은 상대가 만남 여부(OK)를 판단하고, 양쪽이 동의한 경우 연락처를 공개해 만남을 진행하기 위함" },
      { label: "제공 항목", text: "사진(얼굴·스타일), 성함, 나이, 키, 직업, 거주지, MBTI, 흡연 여부, 음주 빈도, 종교, 취미, 소개 글(성격 및 연애관, 매력포인트, 만나고 싶은 분). 학력, 연봉 구간, 자산 규모 구간, 자차·자가 여부는 회원이 공개를 선택한 항목만 제공하며(기본 비공개), 공개 여부와 관계없이 운영자가 선호 조건에 맞는 상대를 찾는 데 사용합니다. 휴대폰 번호는 양쪽이 모두 매칭 희망하고 두 분 모두 매칭권 결제가 확인된 경우에만 상대에게 제공합니다." },
      { label: "보유·이용 기간", text: "소개가 끝나거나 회원이 탈퇴할 때까지. 제공받은 회원은 해당 정보를 소개 목적 외에 이용하거나 외부에 공유할 수 없습니다." },
      { label: "동의 거부 권리", text: REFUSAL },
    ],
  },
];

export const REQUIRED_CONSENT_KINDS: ConsentKind[] = CONSENT_ITEMS.filter((c) => c.required).map((c) => c.kind);
