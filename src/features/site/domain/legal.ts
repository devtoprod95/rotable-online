import { CONSENT_ITEMS, CONSENT_KIND, CONSENT_VERSION, type ConsentKind } from "@/features/auth/domain/consents";
import { WITHDRAWAL_KEEP_YEARS } from "@/features/member/domain/member-options";

/**
 * 공개 약관·개인정보처리방침(/terms, /privacy)의 내용. 동의 항목과 겹치는 내용(수집 항목·목적·제3자 제공·약관 본문)은 CONSENT_ITEMS 를 그대로 읽어
 * 가입 화면의 동의 문구와 어긋나지 않게 하고, 여기에는 방침에만 있는 절(파기·위탁·권리·안전조치·쿠키·문의)만 쓴다.
 * 사업자 정보(상호·대표자·사업자등록번호·통신판매업 신고번호)가 정해지면 LEGAL_OPERATOR 에 넣는다.
 */

export interface LegalRow {
  label: string;
  text:  string;
}

export interface LegalSection {
  title: string;
  rows:  LegalRow[];
}

/** 시행일. 동의 문구 버전(CONSENT_VERSION)의 날짜 부분이 원본이다. 예) 2026-12-07 */
export const LEGAL_EFFECTIVE_DATE = CONSENT_VERSION.split(".")[0];

/** 운영자 표시. 사업자 등록 전이라 서비스 이름만 쓴다. */
export const LEGAL_OPERATOR = "로테이블 온라인 운영진";

/** 동의 항목의 안내문 중 "동의 거부 권리"를 뺀 줄(공개 문서에서는 거부 안내가 필요 없다). */
function consentRows(kind: ConsentKind): LegalRow[] {
  return (CONSENT_ITEMS.find((c) => c.kind === kind)?.body ?? []).filter((row) => row.label !== "동의 거부 권리");
}

const consentTitle = (kind: ConsentKind): string => CONSENT_ITEMS.find((c) => c.kind === kind)?.title ?? "";

/** 이용약관. 가입 조건(나이·미혼)과 약관 동의 본문. */
export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: "가입 조건",
    rows:  [
      { label: "나이", text: `${consentTitle(CONSENT_KIND.AGE)} 확인이 필요합니다. 만 19세 미만은 가입할 수 없습니다.` },
      ...consentRows(CONSENT_KIND.SINGLE),
    ],
  },
  { title: "서비스 이용", rows: consentRows(CONSENT_KIND.TERMS) },
];

/** 개인정보 처리를 맡기는 업체. 사진 저장소는 서버 설정(PHOTO_STORAGE)에 따라 달라 화면이 그때 값을 넘긴다. */
function processorRows(photoStorage: string | undefined): LegalRow[] {
  const rows: LegalRow[] = [
    { label: "Railway Corporation", text: "서비스 서버 운영" },
    { label: "Supabase, Inc.",      text: "회원 정보 데이터베이스 보관" },
  ];
  if (photoStorage === "s3") {
    rows.push({ label: "Amazon Web Services, Inc.", text: "회원 사진 파일 보관" });
  } else if (photoStorage === "firebase") {
    rows.push({ label: "Google LLC (Firebase)", text: "회원 사진 파일 보관" });
  }

  return rows;
}

/** 개인정보처리방침(개인정보 보호법 제30조). photoStorage = process.env.PHOTO_STORAGE */
export function privacySections(photoStorage: string | undefined): LegalSection[] {
  return [
    { title: "수집하는 개인정보와 이용 목적", rows: consentRows(CONSENT_KIND.PRIVACY) },
    { title: "민감정보(종교) 처리",          rows: consentRows(CONSENT_KIND.SENSITIVE) },
    { title: "소개 상대에게 제공하는 정보",   rows: consentRows(CONSENT_KIND.PROFILE_OUT) },
    {
      title: "탈퇴 후 보관과 파기",
      rows:  [
        { label: "바로 파기", text: "탈퇴하면 프로필, 사진(얼굴·스타일·신분증·직업 증명), 선호 조건, 로그인 정보, 알림 구독을 바로 지웁니다. 사진 파일은 저장소에서 삭제해 복구할 수 없습니다." },
        { label: "분리 보관", text: `전자상거래법에 따른 대금 결제·공급 기록 확인을 위해 성함, 휴대폰 번호, 주문·환불 기록을 다른 회원 정보와 분리해 탈퇴 후 ${WITHDRAWAL_KEEP_YEARS}년 동안 보관합니다. 결제·환불 분쟁 확인 외의 목적으로는 이용하지 않으며, 기한이 지나면 자동으로 지웁니다.` },
        { label: "재가입",    text: "탈퇴한 뒤에도 같은 휴대폰 번호로 다시 가입할 수 있습니다. 다시 가입하면 이전 정보를 이어 쓰지 않고 새 회원으로 심사합니다." },
      ],
    },
    { title: "개인정보 처리 위탁", rows: [{ label: "안내", text: "서비스 운영을 위해 아래 업체의 서버에 개인정보를 보관합니다. 업체의 서버는 국외에 있을 수 있습니다." }, ...processorRows(photoStorage)] },
    {
      title: "회원의 권리와 행사 방법",
      rows:  [
        { label: "직접 하기", text: "내 정보 화면에서 사진, 소개 글, 선호 조건, 프로필 공개 항목을 고치고, 탈퇴할 수 있습니다." },
        { label: "요청하기",  text: "그 밖의 정보 열람·정정·삭제·처리 정지는 카카오톡 1:1 문의로 요청해 주세요. 확인 후 지체 없이 처리합니다." },
      ],
    },
    {
      title: "안전하게 지키는 방법",
      rows:  [
        { label: "암호화",    text: "비밀번호는 복원할 수 없는 방식으로 암호화해 저장하고, 모든 통신은 암호화(HTTPS)합니다." },
        { label: "접근 제한", text: "회원 정보는 권한을 받은 운영진만 볼 수 있습니다. 신분증·직업 증명 사진은 가입 심사를 위해 운영진만 보며, 다른 회원에게는 보이지 않습니다." },
        { label: "사진 보호", text: "사진은 공개 주소 없이 보관하고, 본인과 소개받은 상대, 권한을 받은 운영진에게만 보여 줍니다." },
      ],
    },
    {
      title: "쿠키",
      rows:  [
        { label: "사용 목적",   text: "로그인 상태를 유지하는 쿠키를 사용합니다. 광고·행태 분석 목적의 쿠키는 사용하지 않습니다. 브라우저 설정에서 쿠키를 막으면 로그인이 필요한 기능을 쓸 수 없습니다." },
        { label: "유입 경로",   text: "어느 안내 링크(예: 문토·프립·네이버·오프라인 로테이블)로 들어왔는지 집계하기 위해 접속 경로와 임의로 만든 방문자 구분 값을 저장합니다. IP 주소와 기기 정보는 저장하지 않으며, 이 값으로 개인을 알아볼 수 없습니다. 가입하면 가입 직전 접속 경로가 가입 기록에 연결됩니다. 접속 기록은 가입하지 않으면 7일 뒤 지우고 날짜·경로별 방문자 수 합계만 남기며, 접속 경로 쿠키도 7일 뒤 사라집니다." },
      ],
    },
    { title: "개인정보 보호 문의", rows: [{ label: "담당", text: `${LEGAL_OPERATOR}. 개인정보와 관련한 문의·불만은 카카오톡 1:1 문의로 남겨 주세요. 개인정보 침해에 대한 신고·상담은 개인정보침해신고센터(국번 없이 118, privacy.kisa.or.kr)에서도 받을 수 있습니다.` }] },
  ];
}
