/* eslint-disable @next/next/no-img-element -- 이미지로 내보낼 그림이라 next/image(지연 로딩·srcset) 대신 원본 img 를 그대로 그린다 */
import { Fragment } from "react";
import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_POLICY, MATCH_TICKET_RETURN_NOTICE, MATCH_WISH_WARNING } from "@/features/payment/domain/match-ticket";
import { OPEN_EVENT, REFUND_POLICY_TEXT } from "@/features/payment/domain/payment";
import { MAX_INTRODUCE, NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { GENDER, GENDER_OPTIONS, JOIN_MIN_HEIGHT, LIMITS, WITHDRAWAL_KEEP_YEARS, PREF_PICK_LIMIT, PROFILE_TEXT_FIELDS, REGION_OPTIONS, joinBirthYearText, type Gender, type ProfileTextKey } from "@/features/member/domain/member-options";
import { PUSH_KIND, PUSH_MESSAGE, type PushKind } from "@/features/push/domain/push";
import { OPENING_NOTICE } from "@/features/introduction/domain/opening-notice";
import { DETAIL_PLATFORMS, type DetailPlatform } from "@/features/marketing/domain/detail-page";

export interface DetailPlan {
  name:         string;
  profileCount: number;
}

/**
 * 그림에 들어가는 값. 외부 판매 플랫폼은 외부 경로 안내를 금지하므로 사이트 주소·오픈채팅 같은 연결 경로는 넣지 않는다.
 * 구매하면 운영진이 직접 연락해 가입 방법과 안내를 전한다.
 */
export interface DetailPageData {
  platform:  DetailPlatform;
  plans:     DetailPlan[]; // 원본 ticket_plans (가격은 플랫폼 판매가라 쓰지 않는다)
  prefItems: string[];     // 원본 PREF_ITEMS
}

const OFFLINE = "/images/offline";

/**
 * 프로필 미리보기 예시(왼쪽 남자, 오른쪽 여자). 실제 소개 화면(IntroProfileView, /me/preview)과 같은 구성·순서·성별 색으로 그린다:
 * 사진(이름·출생·키·성별을 사진 위에) → 답하기 버튼 → 프로필 격자(출생은 한 줄 전체, 긴 값도 한 줄 전체) → 취미 → 소개 세 문항(만나고 싶은 분은 성별 색 상자).
 * 사진은 실존 인물이 아닌 생성 이미지(storage/dummy-photos 에서 골라 public/images/detail 에 둠)이고, 얼굴은 파일에 모자이크해 두었다. 그림에 "예시 프로필"이라고 밝힌다.
 */
const SAMPLE_PROFILES: { gender: Gender; photo: string; name: string; birthYear: number; height: number; facts: [string, string][]; hobbies: string[]; texts: Record<ProfileTextKey, string> }[] = [
  {
    gender:    GENDER.MALE,
    photo:     "/images/detail/sample-male-face.jpg",
    name:      "이○○",
    birthYear: 1991,
    height:    178,
    facts:     [["직업", "IT 기업 개발자"], ["사는 곳", "경기 성남시"], ["MBTI", "ISTJ"], ["종교", "무교"], ["흡연", "비흡연"], ["음주", "주 1번"]],
    hobbies:   ["러닝", "요리", "여행"],
    texts:     {
      personality: "차분하고 계획적인 편이에요. 연애할 때는 표현을 아끼지 않고, 다툼이 생기면 그날 대화로 풀려고 해요.",
      charm:       "주말 아침엔 한강을 달려서 체력이 좋아요. 직접 만든 요리를 나눠 먹는 걸 좋아해 요리 실력도 자신 있어요.",
      idealType:   "서로의 하루를 궁금해하고, 작은 일에도 고마움을 표현하는 분을 만나고 싶어요.",
    },
  },
  {
    gender:    GENDER.FEMALE,
    photo:     "/images/detail/sample-female-face.jpg",
    name:      "김○○",
    birthYear: 1994,
    height:    163,
    facts:     [["직업", "초등학교 교사"], ["사는 곳", "서울 마포구"], ["MBTI", "ENFJ"], ["종교", "무교"], ["흡연", "비흡연"], ["음주", "한 달에 1~2번"]],
    hobbies:   ["필라테스", "카페 탐방", "전시 관람"],
    texts:     {
      personality: "아이들과 하루를 보내서인지 잘 웃고 대화하는 걸 좋아해요. 연애할 때는 작은 약속을 지키고, 하루 있었던 일을 나누는 시간을 소중히 여겨요.",
      charm:       "주변에서 '같이 있으면 편하다'는 말을 자주 들어요. 주말에는 필라테스를 하고, 새로 생긴 카페나 전시를 잘 찾아내요.",
      idealType:   "약속을 소중히 여기고, 대화가 편안한 분이면 좋겠어요.",
    },
  },
];

/** 섹션 하나. data-dp-section 이 붙은 요소 경계에서만 이미지를 나눈다. */
function Section({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section data-dp-section className={"dp-section " + (className ?? "")}>{children}</section>;
}

function Heading({ eyebrow, title, lead }: { eyebrow: string; title: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <div className="dp-heading">
      <p className="dp-eyebrow">{eyebrow}</p>
      <h2 className="dp-title">{title}</h2>
      {lead ? <p className="dp-lead">{lead}</p> : null}
    </div>
  );
}

/** 이 글자 수를 넘는 값은 한 줄 전체를 쓴다(IntroProfileView 의 WIDE_LENGTH 와 같다). */
const SAMPLE_WIDE_LENGTH = 8;

function SampleProfile({ profile, year }: { profile: (typeof SAMPLE_PROFILES)[number]; year: number }) {
  const tone   = profile.gender === GENDER.MALE ? "dp-tone-m" : "dp-tone-f";
  const age    = year - profile.birthYear;
  const shorts = profile.facts.filter(([, v]) => v.length <= SAMPLE_WIDE_LENGTH);
  const wides  = profile.facts.filter(([, v]) => v.length > SAMPLE_WIDE_LENGTH);
  const cells  = [
    { label: "출생", value: `${profile.birthYear}년생 (${age}세)`, full: true },
    ...shorts.map(([label, value], i) => ({ label, value, full: shorts.length % 2 === 1 && i === shorts.length - 1 })),
    ...wides.map(([label, value]) => ({ label, value, full: true })),
  ];

  return (
    <div className={`dp-phone ${tone}`}>
      <div className="dp-phone-notch" />
      <div className="dp-profile-body">
        <div className="dp-profile-photo">
          <img src={profile.photo} alt="" />
          <div className="dp-profile-over">
            <b>{profile.name}</b> <span>{profile.birthYear}년생 · {age}세 · {profile.height}cm</span>
            <i className="dp-profile-gender">{GENDER_OPTIONS.find((o) => o.value === profile.gender)?.label}</i>
          </div>
          <div className="dp-profile-dots"><span className="on" /><span /><span /></div>
        </div>
        <div className="dp-profile-actions"><span>패스</span><span className="dp-profile-ok">매칭 희망</span></div>
        <p className="dp-profile-label">프로필</p>
        <div className="dp-profile-grid">
          {cells.map((c) => (
            <div key={c.label} className={c.full ? "full" : ""}><span>{c.label}</span><b>{c.value}</b></div>
          ))}
        </div>
        <p className="dp-profile-label">취미</p>
        <div className="dp-profile-tags">{profile.hobbies.map((h) => <span key={h}>{h}</span>)}</div>
        {/* 소개 세 문항은 실제 소개 화면과 같은 이름·순서(PROFILE_TEXT_FIELDS) */}
        {PROFILE_TEXT_FIELDS.map((field) => (
          <Fragment key={field.key}>
            <p className="dp-profile-label">{field.label}</p>
            <p className={"dp-profile-text" + (field.key === "idealType" ? " dp-profile-ideal" : "")}>{profile.texts[field.key]}</p>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/**
 * 프립·문토에 올릴 상세페이지 그림(폭 DETAIL_WIDTH). 관리자 상세페이지 화면이 미리보기로 그리고, 그대로 이미지로 내보낸다.
 * 숫자·문구는 서비스의 원본 상수와 DB 값을 그대로 읽는다(기한·중요 조건 개수·한 번에 소개하는 인원·이용권·오픈 이벤트·매칭권 정책·알림 문구).
 * 흐름: 오프라인에서 쌓은 신뢰 → 그 기준을 그대로 옮긴 온라인 소개 → 실제 화면 → 구매·이용 → 안심 → 질문·유의사항.
 */
export function DetailPageArtwork({ data }: { data: DetailPageData }) {
  const platform = DETAIL_PLATFORMS[data.platform];
  const fixed     = platform.fixedPrice !== null; // 정액 참가비 플랫폼(문토): 판매가·구매·환불 문구 대신 오픈 기념 이벤트와 참가비 안내를 그린다
  const fee       = platform.fixedPrice ?? 0;
  const feeLabel  = fee % 10_000 === 0 ? `${fee / 10_000}만원` : `${fee.toLocaleString("ko-KR")}원`;

  // 무료 이벤트 판의 매칭권 안내. 구매를 전제로 한 문장 대신, 매칭권이 "확인"되는지로 쓴다(규칙은 match-ticket.ts 와 같다).
  const returnNotice = fixed
    ? `이벤트로 받은 매칭권은 상대가 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권을 확인받지 못하거나 정지·탈퇴해 연결되지 못하면 자동으로 돌려드려요. 다음 매칭에 그대로 쓸 수 있어요.`
    : MATCH_TICKET_RETURN_NOTICE;
  const policyNotices = fixed
    ? [
      "매칭 희망은 되돌릴 수 없어요. 상대도 매칭 희망을 보내 서로 매칭 희망이 되면, 매칭권이 확인되지 않을 경우 서비스를 이용할 수 없어요.",
      `서로 매칭 희망이 된 뒤 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권이 확인되지 않으면 이용이 정지돼요.`,
      returnNotice,
      MATCH_TICKET_POLICY[MATCH_TICKET_POLICY.length - 1], // 귀책사유 이용 제한
    ]
    : [MATCH_WISH_WARNING, ...MATCH_TICKET_POLICY];

  // 막 오픈해 소개할 회원을 모집하는 중이라는 안내. 이용 순서·질문·유의사항에서 같은 문구를 쓴다(원본은 여기 한 곳).
  const openingTitle  = OPENING_NOTICE.title; // 문구의 원본은 OPENING_NOTICE(회원 화면과 같다)
  const openingBody   = OPENING_NOTICE.body;
  const openingNotice = `${openingTitle}. ${openingBody}`;
  const openingAlert  = (
    <div className="dp-alert" role="note">
      <i className="ti ti-hourglass-high" aria-hidden="true" />
      <div>
        <p className="dp-alert-title">{openingTitle}</p>
        <p className="dp-alert-body">{openingBody}</p>
      </div>
    </div>
  );

  const worries = [
    { q: "온라인 소개팅, 믿을 수 있을까?",           a: <>오프라인 소개팅을 운영하는 <b>운영진이 사진과 소개 글을 한 분씩 직접 심사</b>해요. 승인된 회원끼리만 소개돼요.</> },
    { q: "내 조건과 다른 분이 소개되진 않을까?",     a: <>회원님이 고른 <b>중요 조건에 맞는 분을 먼저 찾아</b> 소개해요. 조건에 맞지 않는 분은 추천 후보에서 빠져요.</> },
    { q: "내 연락처가 먼저 알려지진 않을까?",       a: <><b>두 분 모두 매칭을 희망하고 매칭권이 확인된 뒤에만</b> 휴대폰 번호를 공개해요.</> },
    { q: "답 없는 상대를 계속 기다리게 되진 않을까?", a: <>매칭 희망을 받으면 <b>{NO_REPLY_DAYS}일 안에 답하는 규칙</b>이 있어요. 기다림 없이 다음 만남으로 이어져요.</> },
  ];

  const facts = [
    { icon: "shield-check",    title: "가입 심사 후 이용", body: "운영진이 승인한 분만 소개돼요" },
    ...(fixed ? [{ icon: "message-heart", title: "가입 안내는 참여 후", body: "필요한 준비물은 운영진이 알려 드려요" }] : [{ icon: "id", title: "서류 제출", body: "신분증·직업 증명을 등록해요" }]),
    { icon: "heart-handshake", title: "미혼만 가입",      body: "나이·키·지역 조건이 있어요" },
  ];

  const bridge = [
    { offline: "현장에서 참가자를 한 분씩 맞이해요",      online: "가입한 분의 사진과 소개 글을 운영진이 한 분씩 심사해요" },
    { offline: "진행자가 대화가 잘 이어지도록 챙겨요",    online: "운영진이 두 분의 프로필과 조건을 보고 직접 골라 소개해요" },
    { offline: "서로 선택해야만 매칭이 성사돼요",          online: "두 분 모두 매칭을 희망해야만 다음 단계로 이어져요" },
    { offline: "매너를 지키지 않으면 다시 참여할 수 없어요", online: "응답 기한과 이용 정지 규칙으로 성실한 회원만 남아요" },
  ];

  /**
   * 이용 순서(플랫폼 구매 → 연락처 공개) 한 곳. 실제 서비스 흐름과 같은 순서이고, 단계마다 그때 받는 실제 알림 문구(PUSH_MESSAGE)를 붙인다.
   * note 는 그 단계에서 알아 둘 규칙.
   */
  const onlineFlow: { icon: string; title: string; body: string; note?: string; push?: PushKind }[] = [
    fixed
      ? { icon: "gift",               title: `${platform.name}에서 참여 신청해요`, body: `오픈 기념 이벤트로 온라인 소개팅을 ${feeLabel}에 제공해요.`,                                                    note: "참여 신청을 마치면 다음 안내를 보내 드려요." }
      : { icon: "shopping-bag",       title: `${platform.name}에서 이용권을 구매해요`, body: "원하는 이용권을 골라 구매해요.",                                                                         note: "중요 조건을 더 고르고 싶다면 추가 옵션을 함께 담아 주세요." },
    { icon: "message-heart",          title: "운영진이 직접 연락드려요",                body: fixed ? "참여를 확인한 운영진이 가입 방법과 이용 안내를 직접 보내 드려요." : "구매를 확인한 운영진이 가입 방법과 이용 안내를 직접 보내 드려요." },
    { icon: "user-edit",              title: "프로필을 등록해요",                    body: fixed ? "안내에 따라 사진과 소개 글(성격 및 연애관·매력포인트·만나고 싶은 분)을 등록해요. 가입 심사에 필요한 준비물은 운영진이 알려 드려요." : "안내에 따라 사진과 소개 글(성격 및 연애관·매력포인트·만나고 싶은 분), 신분증과 직업 증명을 등록해요.",                                                   note: "필요한 사진과 서류는 아래 가입 조건에서 확인해 주세요." },
    { icon: "rosette-discount-check", title: "운영진이 승인해요",                    body: fixed ? "등록한 내용을 운영진이 한 분씩 확인하고 승인해요." : "등록한 사진·소개 글·신분증·직업 증명을 운영진이 한 분씩 확인하고 승인해요.",                                               push: PUSH_KIND.APPROVED },
    { icon: "adjustments-alt",        title: "중요 조건을 골라요",                   body: `원하는 분의 조건 중 꼭 지켜야 할 조건을 기본 ${PREF_PICK_LIMIT.DEFAULT}개, 최대 ${PREF_PICK_LIMIT.MAX}개까지 골라요.`, note: "운영진은 고른 중요 조건에 맞는 분을 먼저 찾아요." },
    { icon: "mail-heart",             title: "운영진이 고른 소개가 도착해요",             body: `남은 소개 수에 맞춰 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요. 한꺼번에 쏟아지지 않아 한 분 한 분 천천히 볼 수 있어요.`,         note: "휴대폰 홈 화면에 앱처럼 설치하면 알림으로 바로 받아요.", push: PUSH_KIND.INTRODUCTION },
    { icon: "id-badge-2",             title: "프로필을 보고 마음을 정해요",              body: "사진, 기본 정보, 취미, 성격 및 연애관, 매력포인트, 만나고 싶은 분까지 보고 매칭 희망 또는 패스를 골라요.",                                           note: "학력·연봉·자산·자차·자가는 본인이 공개하기로 한 항목만 보여요." },
    { icon: "heart-plus",             title: "나를 선택한 분도 알려 드려요",             body: `상대가 먼저 나에게 매칭 희망을 보내면 알려 드려요. ${NO_REPLY_DAYS}일 안에 매칭 희망 또는 패스로 답해 주세요.`,                   note: "이 답은 내 소개 수를 쓰지 않아요.",            push: PUSH_KIND.CHOSEN_ME },
    { icon: "hearts",                 title: "서로 매칭 희망이 되면 매칭권",             body: fixed ? `두 분 모두 매칭을 희망하면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 각자 매칭권이 필요해요. 이벤트로 받은 매칭권 1회를 쓸 수 있어요.` : `두 분 모두 매칭을 희망하면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 각자 매칭권을 구매해요.`,                           push: PUSH_KIND.MUTUAL },
    { icon: "phone-call",             title: "연락처가 공개되고 만남으로",               body: "두 분의 매칭권이 확인되면 서로의 휴대폰 번호가 공개돼요. 이제 직접 연락해 만남을 정해요.",                                       push: PUSH_KIND.CONTACT_OPEN },
  ];

  const strengths = [
    { icon: "users-group",     title: "오프라인 운영진이 직접 소개",   body: "알고리즘에만 맡기지 않아요. 오프라인 행사에서 참가자를 맞이해 온 운영진이 두 분의 프로필을 직접 보고 소개해요." },
    { icon: "adjustments-alt", title: "중요 조건은 꼭 맞춰서",         body: `꼭 지켜야 할 조건을 중요 조건으로 고르면, 그 조건에 맞는 분을 먼저 소개해요. 기본 ${PREF_PICK_LIMIT.DEFAULT}개, 최대 ${PREF_PICK_LIMIT.MAX}개까지 고를 수 있어요.` },
    { icon: "shield-check",    title: "가입부터 심사해요",             body: "사진과 소개 글을 운영진이 확인하고 승인한 회원만 소개를 받고, 다른 회원에게 소개돼요." },
    { icon: "lock",            title: "연락처는 마지막에 공개",         body: "프로필을 보고 서로 마음이 맞았을 때, 두 분의 매칭권이 확인된 뒤에만 연락처를 주고받아요." },
    { icon: "clock-heart",     title: "기다림이 길지 않게",             body: `매칭 희망에는 ${NO_REPLY_DAYS}일 안에 답해야 해요. 답이 없는 상대 때문에 시간을 쓰지 않아요.` },
  ];

  // 가입 조건. 원본은 JOIN_AGE·JOIN_MIN_HEIGHT·REGION_OPTIONS·LIMITS(가입 화면·가입 API 가 같은 값으로 확인한다). 출생연도는 그림을 만드는 해 기준.
  const year       = new Date().getFullYear();
  const joinPeople = [GENDER.MALE, GENDER.FEMALE].map((gender) => ({
    gender,
    label: GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? "",
    rules: [
      "미혼(결혼 경험 없음)",
      joinBirthYearText(gender, year),
      ...(JOIN_MIN_HEIGHT[gender] ? [`키 ${JOIN_MIN_HEIGHT[gender]}cm 이상`] : []),
      `${REGION_OPTIONS.join(", ")} 거주`,
    ],
  }));
  const joinDocs = [
    { icon: "camera",    title: `얼굴 사진 ${LIMITS.FACE_PHOTO_COUNT}장 + 스타일 사진 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장`, body: "본인 얼굴이 잘 보이는 사진과 평소 모습을 보여 주는 사진" },
    { icon: "id",        title: "신분증 1장",                                                                                body: "본인 확인용. 사진·이름·생년월일만 보이는 사진" },
    { icon: "briefcase", title: "직업 증명 1장",                                                                             body: "명함, 재직 증명서, 사원증 등" },
    { icon: "writing",   title: "나를 소개하는 글 세 가지",                                                                  body: `${PROFILE_TEXT_FIELDS.map((f) => f.short).join(" · ")} 각각 ${LIMITS.TEXT_MIN}자 이상` },
  ];




  const safety = [
    { title: "운영진 가입 심사",     body: fixed ? "얼굴이 잘 보이는 사진과 소개 글을 운영진이 직접 확인해요. 다른 사람의 사진이나 정보는 등록할 수 없어요." : "얼굴이 잘 보이는 사진과 소개 글, 신분증과 직업 증명을 운영진이 직접 확인해요. 다른 사람의 사진이나 정보는 등록할 수 없어요." },
    { title: "연락처 보호",          body: "소개받은 분에게는 프로필만 보여요. 휴대폰 번호는 서로 매칭을 희망하고 두 분의 매칭권이 확인됐을 때만 공개돼요." },
    { title: "응답 기한 규칙",       body: `매칭 희망을 받고 ${NO_REPLY_DAYS}일 동안 답하지 않거나, 서로 매칭 희망 후 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권이 ${fixed ? "확인되지" : "구매되지"} 않으면 이용이 정지돼요.` },
    { title: "연결되지 못하면 매칭권 반환", body: returnNotice },
  ];

  /**
   * 개인정보 보호 안내. 서비스에 실제로 구현된 것만, 회원 입장에서 와닿는 말로 적는다(없는 조치는 쓰지 않는다).
   * 근거: HTTPS·비밀번호 scrypt 해시·HttpOnly/Secure 세션 쿠키·로그인 실패 잠금(auth/server), 항목별 동의 기록(member_consents),
   *       탈퇴 시 삭제와 분리 보관(WITHDRAWAL_KEEP_YEARS, docs/product/suspend-withdraw.md).
   */
  const privacy = [
    { icon: "lock-check", title: "암호화 통신과 안전한 로그인",                     body: "접속 내용은 암호화돼서 중간에 새어 나가지 않아요. 비밀번호는 운영진도 알 수 없게 저장하고, 누군가 내 계정에 들어오려고 비밀번호를 계속 틀리면 잠시 로그인을 막아요." },
    { icon: "file-check", title: "항목별 동의와 동의 기록",                         body: "개인정보 수집, 민감정보, 상대에게 내 프로필을 보여 주는 것까지 항목마다 따로 읽고 동의하게 해요. 어떤 안내문에 언제 동의했는지도 기록해 둬요." },
    { icon: "trash",      title: `탈퇴하면 삭제, 분쟁 확인용만 ${WITHDRAWAL_KEEP_YEARS}년`, body: `마음이 바뀌어 탈퇴하면 프로필과 사진은 삭제돼요. ${fixed ? "분쟁이 생겼을 때" : "결제나 환불 분쟁이 생겼을 때"} 확인할 이름과 휴대폰 번호만 법에 따라 따로 떼어 ${WITHDRAWAL_KEEP_YEARS}년 보관하고, 기간이 지나면 자동으로 지워요.` },
  ];

  const faqs = [
    { q: fixed ? `${platform.name}에서 참여 신청했어요. 다음엔 뭘 하나요?` : `${platform.name}에서 구매했어요. 다음엔 뭘 하나요?`, a: `${fixed ? "참여를 확인한" : "구매를 확인한"} 운영진이 직접 연락드려 가입 방법과 이용 안내를 전해 드려요. 안내에 따라 프로필을 등록하면 심사 후 소개가 시작돼요.` },
    { q: "오프라인 로테이블과 무엇이 다른가요?",              a: "오프라인은 정해진 날 한 장소에서 여러 분과 직접 대화해요. 온라인은 시간과 장소에 얽매이지 않고, 같은 운영진이 조건에 맞는 분을 골라 프로필로 소개해요." },
    { q: "소개는 언제부터 받나요?",                       a: `가입 심사가 끝나면 소개가 시작돼요. ${openingNotice}` },
    { q: "소개는 어떻게 받나요?",                              a: `이용권에 포함된 인원만큼, 운영진이 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요. 새 소개가 도착하면 알림으로 알려 드려요.` },
    { q: "중요 조건은 몇 개까지 고를 수 있나요?",              a: fixed ? `오픈 기념 이벤트로 ${PREF_PICK_LIMIT.DEFAULT}개를 고를 수 있어요.` : `이용권에 ${PREF_PICK_LIMIT.DEFAULT}개가 포함돼요. 더 고르고 싶다면 이용권을 살 때 추가 옵션으로 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.` },
    { q: "학력이나 연봉도 상대에게 보이나요?",                 a: "학력, 연봉, 자산, 자차, 자가는 내가 공개하기로 한 항목만 보여요. 공개하지 않은 항목은 소개 화면에 나타나지 않아요." },
    { q: "내 정보는 안전하게 다뤄지나요?", a: "접속은 암호화되고, 비밀번호는 운영진도 알 수 없게 저장돼요. 개인정보는 항목마다 따로 동의받고, 탈퇴하면 프로필과 사진은 삭제돼요(분쟁 확인용 이름·연락처만 따로 5년 보관). 자세한 내용은 위 \'내 정보는 이렇게 지켜요\'를 확인해 주세요." },
    ...(fixed
      ? [
        { q: "참가비는 얼마인가요?",                     a: `${platform.name} 참가비는 ${feeLabel}이에요. 오픈 기념 이벤트(${OPEN_EVENT.period})로 ${OPEN_EVENT.package}을 제공해요.` },
        { q: "이벤트로 받은 매칭권은 어떻게 쓰나요?", a: `서로 매칭 희망이 되면 보유한 매칭권을 한 장 써서 연결돼요. 서로 매칭 희망이 된 시점부터 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 두 분 모두 매칭권이 확인되어야 연락처가 공개돼요.` },
        { q: "상대가 매칭권을 확인받지 못하면요?",   a: returnNotice },
      ]
      : [
        { q: "매칭권은 언제 구매하나요?",              a: `서로 매칭을 희망한 뒤에 구매해요. 서로 매칭 희망이 된 시점부터 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 구매해 주세요.` },
        { q: "결제 금액은 얼마인가요?",                a: `이용권과 추가 옵션은 ${platform.name} 상품 옵션의 판매가를 따라요. 플랫폼마다 가격이 다를 수 있어요. 매칭권은 서로 매칭 희망이 된 뒤 운영진이 구매 방법과 금액을 안내해요.` },
        { q: "이용권 말고 추가로 드는 비용이 있나요?", a: "가입과 심사, 소개를 받는 데는 이용권 외에 비용이 들지 않아요. 중요 조건을 더 고르고 싶을 때 추가 옵션을, 서로 매칭 희망이 되어 연락처를 주고받을 때 매칭권을 구매해요." },
        { q: "이용권은 환불되나요?",                   a: REFUND_POLICY_TEXT },
        { q: "상대가 매칭권을 사지 않으면요?",         a: MATCH_TICKET_RETURN_NOTICE },
        { q: "매칭권은 환불되나요?",                   a: `${REFUND_POLICY_TEXT} 서로 매칭 희망에 쓴 매칭권은 서비스가 제공된 것이라 환불 대상이 아니에요. 다만 상대가 매칭권을 사지 않아 연결되지 못하면, 쓴 매칭권을 자동으로 되돌려드려요(환불이 아니라 다시 쓸 수 있게 돌려드리는 거예요).` },
      ]),
  ];

  return (
    <div className="dp-root">
      {/* 첫 화면 */}
      <Section className="dp-hero">
        <div className="dp-brand">
          <img src="/rotable-logo.png" alt="" width={74} height={74} />
          <span>Rotable Online</span>
        </div>
        <span className="dp-free-badge">🎁 {OPEN_EVENT.reason} · {OPEN_EVENT.period}</span>
        <p className="dp-hero-eyebrow">오프라인 소개팅 로테이블이 만든 온라인 소개팅</p>
        {fixed ? (
          <h1 className="dp-hero-title">지금 오픈 기념으로,<br />온라인 소개팅을 <em>{feeLabel}</em>에 시작해요</h1>
        ) : (
          <h1 className="dp-hero-title">현장에서 지켜 온 기준 그대로,<br /><em>온라인에서도 직접</em> 소개해요</h1>
        )}
        <p className="dp-hero-lead">{fixed ? <>운영진이 직접 고른 분을 소개해 드려요.<br />중요한 조건은 꼭 맞추고, 서로 원할 때만 연락처를 공개해요.</> : <>중요한 조건은 꼭 맞춘 분으로,<br />서로 원할 때만 연락처를 공개해요.</>}</p>
        <div className="dp-hero-photo">
          <img src={`${OFFLINE}/rotation-1.jpg`} alt="" />
          <span>로테이블 오프라인 1:1 로테이션 소개팅 현장</span>
        </div>
        {/* 구매 전에 알아야 할 핵심을 맨 위에 먼저 밝힌다(가입 심사·제출 서류·가입 조건). 자세한 내용은 아래 가입 조건에 있다. */}
        <ul className="dp-facts" aria-label={fixed ? "참여 전 꼭 확인" : "구매 전 꼭 확인"}>
          {facts.map((f) => (
            <li key={f.title}>
              <i className={`ti ti-${f.icon}`} aria-hidden="true" />
              <b>{f.title}</b>
              <span>{f.body}</span>
            </li>
          ))}
        </ul>
        {openingAlert}
        <div className="dp-event">
          <span className="dp-event-tag">{OPEN_EVENT.period}</span>
          <b>{fixed ? OPEN_EVENT.package : OPEN_EVENT.offer}</b>
          {fixed ? <span className="dp-event-note">{platform.name} 참가비 {feeLabel}</span> : null}
        </div>
      </Section>

      {/* 정액 참가비 플랫폼(문토): 소개부터 매칭권까지 참가비 한 번에 해결된다는 점을 바쁜 분께 와닿게 먼저 강조한다. 구성은 OPEN_EVENT.package(원본)를 나눠 쓴다. */}
      {fixed ? (
        <Section>
          <Heading
            eyebrow="For busy you"
            title={<>소개부터 매칭권까지,<br /><em className="dp-em">{feeLabel}</em> 한 번에 끝내요</>}
            lead="퇴근하면 지치고, 소개팅 알아볼 시간은 늘 부족하죠. 프로필을 하나하나 훑고 소개를 부탁하고 약속을 조율하는 번거로움을 줄였어요. 운영진이 어울리는 분을 직접 골라 소개해 드려요."
          />
          <div className="dp-chips">
            {OPEN_EVENT.package.split(" + ").map((item) => <span key={item} className="dp-chip">{item}</span>)}
          </div>
          <div className="dp-event dp-event-block">
            <span className="dp-event-tag">{platform.name} 참가비 · {OPEN_EVENT.period}</span>
            <b>{feeLabel} 한 번으로 시작해요</b>
            <span className="dp-event-note">고르고 기다리는 시간은 운영진이 덜어 드릴게요.</span>
          </div>
        </Section>
      ) : null}

      {/* 걱정과 답 */}
      <Section className="dp-soft">
        <Heading eyebrow="Why Rotable" title={<>이런 걱정,<br />로테이블이 덜어 드려요</>} />
        <div className="dp-worries">
          {worries.map((w) => (
            <div key={w.q} className="dp-worry">
              <p className="dp-worry-q">{w.q}</p>
              <p className="dp-worry-a">{w.a}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 오프라인 */}
      <Section>
        <Heading
          eyebrow="Offline Rotable"
          title={<>만남을 직접 이어 온<br />오프라인 로테이블</>}
          lead="로테이블은 1:1 로테이션 소개팅과 와인파티를 오프라인에서 직접 운영해요. 현장에서 만남을 이어 온 그 운영진이 온라인 소개도 맡아요."
        />
        <div className="dp-photos">
          {["rotation-2", "rotation-3", "wine-1", "wine-2"].map((name) => <img key={name} src={`${OFFLINE}/${name}.jpg`} alt="" />)}
        </div>
        <p className="dp-caption">실제 오프라인 행사 현장이에요. 참가자 얼굴은 가렸어요.</p>
        <h3 className="dp-subtitle">오프라인 행사 참가 후기</h3>
        <div className="dp-reviews">
          {[1, 2, 3, 4].map((n) => <div key={n} className="dp-review"><img src={`${OFFLINE}/review-${n}.jpg`} alt="" /></div>)}
        </div>
        <p className="dp-caption">오프라인 행사 참가자가 남긴 실제 후기 캡처예요. 이름과 사진은 가렸어요.</p>
      </Section>

      {/* 오프라인 → 온라인 */}
      <Section className="dp-soft">
        <Heading
          eyebrow="Offline to Online"
          title={<>오프라인에서 지켜 온 기준,<br />온라인에서도 그대로예요</>}
          lead="화면 너머의 만남이라 더 신중하게. 현장에서 쌓아 온 운영 방식을 온라인 소개에 그대로 옮겼어요."
        />
        <div className="dp-bridge">
          <div className="dp-bridge-head"><span>오프라인 로테이블</span><span>온라인 로테이블</span></div>
          {bridge.map((row) => (
            <div key={row.offline} className="dp-bridge-row">
              <p>{row.offline}</p>
              <i className="ti ti-arrow-right" aria-hidden="true" />
              <p className="dp-bridge-online">{row.online}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 가입 조건: 이용 순서 바로 위에 두어 구매 전에 확인하게 한다 */}
      <Section>
        <Heading eyebrow="Join" title={<>이런 분이라면<br />함께할 수 있어요</>} lead={`${fixed ? "참여" : "구매"} 전에 가입 조건을 꼭 확인해 주세요. ${year}년 기준이며, 조건에 맞지 않으면 가입이 승인되지 않아요.`} />
        <div className="dp-join-people">
          {joinPeople.map((p) => (
            <div key={p.gender} className={`dp-join-person dp-join-${p.gender === GENDER.MALE ? "m" : "f"}`}>
              <span className="dp-join-avatar"><i className={`ti ti-${p.gender === GENDER.MALE ? "man" : "woman"}`} aria-hidden="true" /></span>
              <div>
                <p className="dp-join-who">{p.label}</p>
                <ul className="dp-join-rules">
                  {p.rules.map((rule) => <li key={rule}><i className="ti ti-circle-check" aria-hidden="true" />{rule}</li>)}
                </ul>
              </div>
            </div>
          ))}
        </div>
        {fixed ? (
          <>
            <p className="dp-subtitle">가입 안내</p>
            <p className="dp-price-note">가입에 필요한 준비물과 방법은 <b>참여 후 운영진이 직접 안내</b>해요.</p>
          </>
        ) : (
          <>
            <p className="dp-subtitle">가입할 때 준비해 주세요</p>
            <div className="dp-join">
              {joinDocs.map((c) => (
                <div key={c.title} className="dp-join-item">
                  <span className="dp-join-icon"><i className={`ti ti-${c.icon}`} aria-hidden="true" /></span>
                  <div>
                    <p className="dp-join-title">{c.title}</p>
                    <p className="dp-join-body">{c.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="dp-caption">신분증과 직업 증명은 운영진만 확인하고, 다른 회원에게는 보이지 않아요.</p>
          </>
        )}
      </Section>

      {/* 이용 순서(구매 → 만남) */}
      <Section className="dp-soft">
        <Heading eyebrow="Online Rotable" title={<>{fixed ? "참여" : "구매"}부터 만남까지<br />이렇게 진행돼요</>} lead={`${fixed ? "참여" : "구매"}부터 연락처 공개까지, 단계마다 무엇을 하고 어떤 알림을 받는지 순서대로 보여 드려요.`} />
        <ol className="dp-timeline">
          {onlineFlow.map((f, i) => {
            const push = f.push ? PUSH_MESSAGE[f.push] : null;

            return (
              <li key={f.title} className="dp-timeline-item">
                <span className="dp-timeline-no">{i + 1}</span>
                <div className="dp-timeline-card">
                  <p className="dp-timeline-title"><i className={`ti ti-${f.icon}`} aria-hidden="true" />{f.title}</p>
                  <p className="dp-card-body">{f.body}</p>
                  {f.note ? <p className="dp-timeline-note">{f.note}</p> : null}
                  {push ? (
                    <div className="dp-notif">
                      <img src="/rotable-logo.png" alt="" width={54} height={54} />
                      <div>
                        <b>{push.title}</b>
                        <span>{push.body}</span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
        {openingAlert}
      </Section>

      {/* 차별점 */}
      <Section>
        <Heading eyebrow="What's different" title="로테이블 온라인은 이렇게 달라요" />
        <div className="dp-cards">
          {strengths.map((s, i) => (
            <div key={s.title} className="dp-card dp-strength">
              <div>
                <p className="dp-no">{String(i + 1).padStart(2, "0")}</p>
                <p className="dp-card-title">{s.title}</p>
                <p className="dp-card-body">{s.body}</p>
              </div>
              <i className={`ti ti-${s.icon} dp-strength-icon`} aria-hidden="true" />
            </div>
          ))}
        </div>
      </Section>

      {/* 중요 조건 */}
      <Section className="dp-soft">
        <Heading
          eyebrow="Your standards"
          title={<>놓치고 싶지 않은 조건,<br />중요 조건으로 고르세요</>}
          lead={`원하는 분의 조건을 적고, 그중 꼭 지켜야 할 조건을 중요 조건으로 골라요. ${fixed ? `오픈 기념 이벤트로 ${PREF_PICK_LIMIT.DEFAULT}개를 고를 수 있어요.` : `이용권에 ${PREF_PICK_LIMIT.DEFAULT}개가 포함되고 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.`}`}
        />
        <div className="dp-chips">
          {data.prefItems.map((label) => <span key={label} className="dp-chip">{label}</span>)}
        </div>
        <p className="dp-pick-ok"><i className="ti ti-circle-check" aria-hidden="true" /> 고른 중요 조건에 맞는 분을 먼저 찾아 소개해요</p>
      </Section>

      {/* 프로필 미리보기 */}
      <Section>
        <Heading eyebrow="Profile preview" title={<>소개받는 프로필을<br />미리 확인해 보세요</>} lead="사진과 기본 정보, 취미, 성격 및 연애관, 매력포인트, 만나고 싶은 분까지 한 화면에서 보고 마음을 정해요." />
        <div className="dp-phones">
          {SAMPLE_PROFILES.map((p) => <SampleProfile key={p.name} profile={p} year={year} />)}
        </div>
        <p className="dp-caption">예시 프로필이에요. 실제 회원이 아니며, 얼굴은 모자이크했어요.</p>
      </Section>

      {/* 이용 안내 */}
      <Section className="dp-soft">
        <Heading eyebrow={fixed ? "Open Event" : "Pricing"} title={fixed ? "오픈 기념 이벤트 안내" : "이용 안내"} />
        {fixed ? (
          <div className="dp-cards">
            <div className="dp-event dp-event-block" style={{ marginTop: 0 }}>
              <span className="dp-event-tag">{platform.name} 참가비</span>
              <b>{feeLabel}</b>
              <span className="dp-event-note">오픈 기념 이벤트 · {OPEN_EVENT.period}</span>
            </div>
            {[
              { pill: "소개", title: "운영진이 직접 소개", body: `이벤트로 드리는 소개 수만큼, 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요` },
              { pill: "중요 조건", title: `중요 조건 ${PREF_PICK_LIMIT.DEFAULT}개 선택`, body: "꼭 지켜야 할 조건에 맞는 분을 먼저 찾아요" },
              { pill: "Match", title: "매칭권 1회", body: "두 분 모두 매칭권이 확인되면 연락처가 공개돼요" },
            ].map((item) => (
              <div key={item.title} className="dp-card dp-price">
                <div>
                  <span className="dp-pill">{item.pill}</span>
                  <p className="dp-card-title">{item.title}</p>
                  <p className="dp-card-body">{item.body}</p>
                </div>
                <span className="dp-price-tag">포함</span>
              </div>
            ))}
          </div>
        ) : (
          <>
        <p className="dp-price-note"><i className="ti ti-info-circle" aria-hidden="true" /> 가격은 <b>{platform.name} 판매가</b>를 따라요. 플랫폼마다 가격이 다를 수 있으니 상품 옵션에서 확인해 주세요.</p>
        <div className="dp-cards">
          {data.plans.map((plan) => (
            <div key={plan.name} className="dp-card dp-price">
              <div>
                <span className="dp-pill">{plan.name}</span>
                <p className="dp-card-title">{plan.name} 이용권</p>
                <p className="dp-card-body">소개 {plan.profileCount}명 · 중요 조건 {PREF_PICK_LIMIT.DEFAULT}개 포함</p>
              </div>
              <span className="dp-price-tag">{platform.name} 판매가</span>
            </div>
          ))}
          <div className="dp-card dp-price">
            <div>
              <span className="dp-pill dp-pill-soft">추가 옵션</span>
              <p className="dp-card-title">중요 조건 추가</p>
              <p className="dp-card-body">이용권과 함께 1개씩, 최대 {PREF_PICK_LIMIT.MAX}개까지</p>
            </div>
            <span className="dp-price-tag">{platform.name} 판매가</span>
          </div>
        </div>
          </>
        )}
        {/* 이용권을 다 써도 "나를 선택한 분"은 계속 온다: 구매를 망설이는 분께 가장 큰 장점이라 카드보다 크게 강조한다 */}
        <div className="dp-keep">
          <i className="ti ti-heart-handshake dp-keep-icon" aria-hidden="true" />
          <span className="dp-keep-tag">이용권이 끝나도</span>
          <p className="dp-keep-title">나를 선택한 분은<br />계속 알려 드려요</p>
          <p className="dp-keep-body">소개를 모두 받은 뒤에도 다른 회원이 나를 매칭 희망하면 바로 알려 드려요.<br />{fixed ? <>마음이 맞으면 <b>바로 만남으로</b> 이어 갈 수 있어요.</> : <>마음이 맞으면 <b>이용권 없이 매칭권만으로</b> 만남을 이어 갈 수 있어요.</>}</p>
        </div>
        {fixed ? null : (
          <>
        <p className="dp-divider"><span>서로 매칭 희망 후</span></p>
        <div className="dp-card dp-price">
          <div>
            <span className="dp-pill dp-pill-deep">Match</span>
            <p className="dp-card-title">매칭권 1회</p>
            <p className="dp-card-body">두 분 모두 매칭권이 확인되면 연락처가 공개돼요</p>
          </div>
          <span className="dp-price-tag">{platform.name} 판매가</span>
        </div>
          </>
        )}
        <div className="dp-event dp-event-block">
          <span className="dp-event-tag">오픈 기념 이벤트 · {OPEN_EVENT.period}</span>
          <b>{fixed ? OPEN_EVENT.package : OPEN_EVENT.offer}</b>
          <span className="dp-event-note">{fixed ? `${platform.name} 참가비 ${feeLabel}으로 이용할 수 있어요.` : "가입 승인 시 대상 회원에게 운영진이 지급해요."}</span>
        </div>
      </Section>

      {/* 안심 */}
      <Section className="dp-dark">
        <Heading eyebrow="Safe meeting" title={<>안심하고 만날 수 있게,<br />로테이블이 지켜요</>} />
        <div className="dp-cards">
          {safety.map((s, i) => (
            <div key={s.title} className="dp-card dp-safe">
              <p className="dp-no">{i + 1}</p>
              <p className="dp-card-title">{s.title}</p>
              <p className="dp-card-body">{s.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 개인정보 보호 */}
      <Section className="dp-soft">
        <Heading eyebrow="Privacy & Security" title={<>내 정보는<br />이렇게 지켜요</>} lead="소개팅이라 내 정보가 더 조심스러운 거 알아요. 이것만은 꼭 지킬게요." />
        <div className="dp-cards">
          {privacy.map((item) => (
            <div key={item.title} className="dp-card dp-strength">
              <div>
                <p className="dp-card-title">{item.title}</p>
                <p className="dp-card-body">{item.body}</p>
              </div>
              <i className={`ti ti-${item.icon} dp-strength-icon`} aria-hidden="true" />
            </div>
          ))}
        </div>
      </Section>

      {/* 자주 묻는 질문 */}
      <Section>
        <Heading eyebrow="Q&A" title="자주 묻는 질문" />
        <dl className="dp-faq">
          {faqs.map((f) => (
            <div key={f.q}>
              <dt><span>Q.</span>{f.q}</dt>
              <dd><span>A.</span>{f.a}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* 유의사항 */}
      <Section className="dp-soft">
        <Heading eyebrow="Notice" title="유의사항" />
        <ul className="dp-notice">
          <li>미혼(결혼 경험 없음)인 분만 가입할 수 있어요. 사실과 다른 것이 확인되면 이용이 정지되고 탈퇴 처리될 수 있어요.</li>
          <li>가입 조건(나이·키·거주 지역)은 해마다 기준 연도에 맞춰 바뀌어요. {fixed ? "참여" : "구매"} 전에 꼭 확인해 주세요.</li>
          <li>운영진 심사 후 승인된 분만 이용할 수 있어요.</li>
          <li>{openingNotice}</li>
          <li>{fixed ? "참여 신청 후" : "구매 후"} 운영진이 연락드려 가입 방법을 안내해요. 심사 결과에 따라 이용이 어려울 수 있어요.</li>
          {policyNotices.map((text) => <li key={text}>{text}</li>)}
        </ul>
      </Section>

      {/* 마무리 */}
      <Section className="dp-closing">
        <img src="/rotable-logo.png" alt="" width={122} height={122} />
        <p className="dp-closing-lead">{fixed ? `${OPEN_EVENT.period}, ${feeLabel}으로 시작할 수 있어요` : `${OPEN_EVENT.reason}이 진행 중이에요 · ${OPEN_EVENT.period}`}</p>
        <p className="dp-closing-title">{fixed ? "지금 참여하고 소개받아 보세요" : "지금 시작하고 이벤트 혜택을 받아 보세요"}</p>
        <span className="dp-closing-sub">오프라인과 온라인을 함께 운영하는 로테이블</span>
      </Section>
    </div>
  );
}
