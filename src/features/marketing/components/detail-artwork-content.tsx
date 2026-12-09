import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_POLICY, MATCH_TICKET_RETURN_NOTICE, MATCH_WISH_WARNING } from "@/features/payment/domain/match-ticket";
import { OPEN_EVENT, REFUND_POLICY_TEXT } from "@/features/payment/domain/payment";
import { MAX_INTRODUCE, NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { GENDER, GENDER_OPTIONS, JOIN_MIN_HEIGHT, LIMITS, WITHDRAWAL_KEEP_YEARS, PREF_PICK_LIMIT, PROFILE_TEXT_FIELDS, REGION_OPTIONS, joinBirthYearText } from "@/features/member/domain/member-options";
import { PUSH_KIND, type PushKind } from "@/features/push/domain/push";
import { OPENING_NOTICE } from "@/features/introduction/domain/opening-notice";
import { DETAIL_PLATFORMS } from "@/features/marketing/domain/detail-page";

import type { DetailPageData } from "@/features/marketing/components/DetailPageArtwork";

/**
 * 상세페이지 그림(DetailPageArtwork)에 들어가는 문구·목록. 숫자·문구는 서비스의 원본 상수와 DB 값을 그대로 읽는다.
 * 플랫폼이 정액 참가비(fixed, 오픈 기간 이벤트의 평생소개권)인지에 따라 판매가·구매·환불 문구가 달라진다. 화면 배치는 DetailPageArtwork 가 정한다.
 */
export function detailArtworkContent(data: DetailPageData) {
  const platform = DETAIL_PLATFORMS[data.platform];
  const fixed     = platform.fixedPrice !== null; // 정액 참가비 플랫폼: 판매가·구매·환불 문구 대신 오픈 기간 이벤트(평생소개권)와 참가비 안내를 그린다
  const fee       = platform.fixedPrice ?? 0;
  const feeLabel  = fee % 10_000 === 0 ? `${fee / 10_000}만원` : `${fee.toLocaleString("ko-KR")}원`;

  // 매칭권 안내. 평생소개권에는 매칭권이 없어 정액 플랫폼도 서로 매칭 희망 뒤 각자 구매한다(규칙은 match-ticket.ts 와 같다).
  // 정액 플랫폼은 참가비 환불을 플랫폼이 맡으므로 서비스 환불 규정(REFUND_POLICY)은 빼고 보여 준다.
  const returnNotice  = MATCH_TICKET_RETURN_NOTICE;
  const policyNotices = fixed
    ? [MATCH_WISH_WARNING, MATCH_TICKET_POLICY[0], returnNotice, MATCH_TICKET_POLICY[MATCH_TICKET_POLICY.length - 1]] // 마지막은 귀책사유 이용 제한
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
      ? { icon: "gift",               title: `${platform.name}에서 참여 신청해요`, body: `${OPEN_EVENT.title}로 ${OPEN_EVENT.planName}을 ${feeLabel}에 제공해요.`,                                                    note: "참여 신청을 마치면 다음 안내를 보내 드려요." }
      : { icon: "shopping-bag",       title: `${platform.name}에서 이용권을 구매해요`, body: "원하는 이용권을 골라 구매해요.",                                                                         note: "중요 조건을 더 고르고 싶다면 추가 옵션을 함께 담아 주세요." },
    { icon: "message-heart",          title: "운영진이 직접 연락드려요",                body: fixed ? "참여를 확인한 운영진이 가입 방법과 이용 안내를 직접 보내 드려요." : "구매를 확인한 운영진이 가입 방법과 이용 안내를 직접 보내 드려요." },
    { icon: "user-edit",              title: "프로필을 등록해요",                    body: fixed ? "안내에 따라 사진과 소개 글(성격 및 연애관·매력포인트·만나고 싶은 분)을 등록해요. 가입 심사에 필요한 준비물은 운영진이 알려 드려요." : "안내에 따라 사진과 소개 글(성격 및 연애관·매력포인트·만나고 싶은 분), 신분증과 직업 증명을 등록해요.",                                                   note: "필요한 사진과 서류는 아래 가입 조건에서 확인해 주세요." },
    { icon: "rosette-discount-check", title: "운영진이 승인해요",                    body: fixed ? "등록한 내용을 운영진이 한 분씩 확인하고 승인해요." : "등록한 사진·소개 글·신분증·직업 증명을 운영진이 한 분씩 확인하고 승인해요.",                                               push: PUSH_KIND.APPROVED },
    { icon: "adjustments-alt",        title: "중요 조건을 골라요",                   body: `원하는 분의 조건 중 꼭 지켜야 할 조건을 기본 ${PREF_PICK_LIMIT.DEFAULT}개 골라요. 따로 추가하면 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.`, note: "운영진은 고른 중요 조건에 맞는 분을 먼저 찾아요." },
    { icon: "mail-heart",             title: "운영진이 고른 소개가 도착해요",             body: `${fixed ? "소개 횟수 제한 없이," : "남은 소개 수에 맞춰"} 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요. 한꺼번에 쏟아지지 않아 한 분 한 분 천천히 볼 수 있어요.`,         note: "휴대폰 홈 화면에 앱처럼 설치하면 알림으로 바로 받아요.", push: PUSH_KIND.INTRODUCTION },
    { icon: "id-badge-2",             title: "프로필을 보고 마음을 정해요",              body: "사진, 기본 정보, 취미, 성격 및 연애관, 매력포인트, 만나고 싶은 분까지 보고 매칭 희망 또는 패스를 골라요.",                                           note: "학력·연봉·자산·자차·자가는 본인이 공개하기로 한 항목만 보여요." },
    { icon: "heart-plus",             title: "나를 선택한 분도 알려 드려요",             body: `상대가 먼저 나에게 매칭 희망을 보내면 알려 드려요. ${NO_REPLY_DAYS}일 안에 매칭 희망 또는 패스로 답해 주세요.`,                   note: "이 답은 내 소개 수를 쓰지 않아요.",            push: PUSH_KIND.CHOSEN_ME },
    { icon: "hearts",                 title: "서로 매칭 희망이 되면 매칭권",             body: fixed ? `두 분 모두 매칭을 희망하면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 각자 매칭권을 구매해요. ${OPEN_EVENT.planName}에는 매칭권이 포함되지 않아요.` : `두 분 모두 매칭을 희망하면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 각자 매칭권을 구매해요.`,                           push: PUSH_KIND.MUTUAL },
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
    { q: "소개는 어떻게 받나요?",                              a: `${fixed ? `${OPEN_EVENT.planName}은 소개 횟수 제한 없이` : "이용권에 포함된 인원만큼"}, 운영진이 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요. 새 소개가 도착하면 알림으로 알려 드려요.` },
    { q: "중요 조건은 몇 개까지 고를 수 있나요?",              a: fixed ? `${OPEN_EVENT.planName}으로 ${PREF_PICK_LIMIT.DEFAULT}개를 고를 수 있어요. 더 고르고 싶다면 가입 후 따로 추가할 수 있어요(최대 ${PREF_PICK_LIMIT.MAX}개).` : `기본 ${PREF_PICK_LIMIT.DEFAULT}개를 이용권과 관계없이 계속 써요. 더 고르고 싶다면 추가 옵션으로 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.` },
    { q: "학력이나 연봉도 상대에게 보이나요?",                 a: "학력, 연봉, 자산, 자차, 자가는 내가 공개하기로 한 항목만 보여요. 공개하지 않은 항목은 소개 화면에 나타나지 않아요." },
    { q: "내 정보는 안전하게 다뤄지나요?", a: "접속은 암호화되고, 비밀번호는 운영진도 알 수 없게 저장돼요. 개인정보는 항목마다 따로 동의받고, 탈퇴하면 프로필과 사진은 삭제돼요(분쟁 확인용 이름·연락처만 따로 5년 보관). 자세한 내용은 위 \'내 정보는 이렇게 지켜요\'를 확인해 주세요." },
    ...(fixed
      ? [
        { q: "참가비는 얼마인가요?",           a: `${platform.name} 참가비는 ${feeLabel}이에요. ${OPEN_EVENT.title}(${OPEN_EVENT.period})로 ${OPEN_EVENT.planName}(${OPEN_EVENT.package})을 제공해요. 한 계정에 한 번만 받을 수 있어요.` },
        { q: "매칭권도 포함되나요?",           a: `${OPEN_EVENT.planName}에는 매칭권이 포함되지 않아요. 서로 매칭 희망이 된 시점부터 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 두 분 모두 매칭권을 구매해야 연락처가 공개돼요. 구매 방법은 운영진이 안내해 드려요.` },
        { q: "상대가 매칭권을 사지 않으면요?", a: returnNotice },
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

  return {
    platform,
    fixed,
    feeLabel,
    policyNotices,
    openingNotice,
    openingAlert,
    worries,
    facts,
    bridge,
    onlineFlow,
    strengths,
    year,
    joinPeople,
    joinDocs,
    safety,
    privacy,
    faqs,
  };
}
