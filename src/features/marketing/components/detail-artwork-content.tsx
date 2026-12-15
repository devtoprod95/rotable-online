import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_POLICY, MATCH_TICKET_RETURN_NOTICE, MATCH_WISH_WARNING } from "@/features/payment/domain/match-ticket";
import { OPEN_EVENT, REFUND_POLICY_TEXT } from "@/features/payment/domain/payment";
import { MAX_INTRODUCE, NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { PREF_PICK_LIMIT, joinBirthYearText } from "@/features/member/domain/member-options";
import { PUSH_KIND, type PushKind } from "@/features/push/domain/push";
import { OPENING_NOTICE } from "@/features/introduction/domain/opening-notice";
import { DETAIL_PLATFORMS, feeText } from "@/features/marketing/domain/detail-page";
import { BRIDGE, CREW, EASY_POINTS, JOIN_DOCS, OWN_STRENGTHS, WORRIES, compareRows, joinPeople, mannerRules, privacyItems, standardSteps } from "@/features/marketing/domain/brand-story";

import type { DetailPageData } from "@/features/marketing/components/DetailPageArtwork";

/**
 * 상세페이지 그림(DetailPageArtwork)에 들어가는 문구·목록. 숫자·문구는 서비스의 원본 상수와 DB 값을 그대로 읽는다.
 * 플랫폼이 정액 참가비(fixed, 문토: 평생소개권 하나)인지, 옵션으로 여러 상품을 파는지(프립)에 따라 판매가·구매·환불 문구가 달라진다. 화면 배치는 DetailPageArtwork 가 정한다.
 * 다른 서비스와의 비교는 업체 이름·정확한 금액 없이 일반적인 방식만 적는다. 실적 숫자·후기는 지어내지 않고 오프라인 행사의 실제 사진·후기 캡처만 쓴다.
 */
export function detailArtworkContent(data: DetailPageData) {
  const platform = DETAIL_PLATFORMS[data.platform];
  const fixed     = platform.fixedFee; // 정액 참가비 플랫폼: 판매가·구매·환불 문구 대신 오픈 기간 이벤트(평생소개권)와 참가비 안내를 그린다
  const fee       = fixed ? data.lifetimePrice : 0; // 정액 참가비 = 평생소개권 가격(DB ticket_plans.price)
  const feeLabel  = feeText(fee);
  const options   = data.options; // 가격은 DB(marketing_platform_prices)에서 읽어 넘긴다
  const events    = options.filter((o) => o.group === "event"); // 오픈 기간 이벤트(택1)
  const startFee  = feeText(fixed ? fee : Math.min(...options.map((o) => o.price))); // 비교표의 "얼마부터"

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

  const worries = WORRIES; // 원본 brand-story.ts(랜딩과 같다)

  const facts = [
    { icon: "shield-check",    title: "가입 심사 후 이용", body: "운영진이 승인한 분만 소개돼요" },
    ...(fixed ? [{ icon: "message-heart", title: "가입 안내는 참여 후", body: "필요한 준비물은 운영진이 알려 드려요" }] : [{ icon: "id", title: "서류 제출", body: "신분증·직업 증명을 등록해요" }]),
    { icon: "heart-handshake", title: "미혼만 가입",      body: "나이·키·지역 조건이 있어요" },
  ];

  const bridge = BRIDGE;

  /**
   * 이용 순서(플랫폼 구매 → 연락처 공개) 한 곳. 실제 서비스 흐름과 같은 순서이고, 단계마다 그때 받는 실제 알림 문구(PUSH_MESSAGE)를 붙인다.
   * note 는 그 단계에서 알아 둘 규칙.
   */
  const onlineFlow: { icon: string; title: string; body: string; note?: string; push?: PushKind }[] = [
    fixed
      ? { icon: "gift",               title: `${platform.name}에서 참여 신청해요`, body: `${OPEN_EVENT.title}로 ${OPEN_EVENT.planName}을 ${feeLabel}에 제공해요.`,                                                    note: "참여 신청을 마치면 다음 안내를 보내 드려요." }
      : { icon: "shopping-bag",       title: `${platform.name}에서 옵션을 골라 구매해요`, body: `원하는 소개권을 골라 구매해요. 오픈 기간에는 이벤트 옵션 ${events.length}가지 중 하나를 고를 수 있어요.`,                                                                         note: "선호 조건을 더 고르고 싶다면 추가 옵션을 함께 담아 주세요." },
    { icon: "message-heart",          title: "운영진이 직접 연락드려요",                body: fixed ? "참여를 확인한 운영진이 가입 방법과 이용 안내를 직접 보내 드려요." : "구매를 확인한 운영진이 가입 방법과 이용 안내를 직접 보내 드려요." },
    { icon: "user-edit",              title: "프로필을 등록해요",                    body: fixed ? "안내에 따라 사진과 소개 글(성격 및 연애관·매력포인트·만나고 싶은 분)을 등록해요. 가입 심사에 필요한 준비물은 운영진이 알려 드려요." : "안내에 따라 사진과 소개 글(성격 및 연애관·매력포인트·만나고 싶은 분), 신분증과 직업 증명을 등록해요.",                                                   note: "필요한 사진과 서류는 아래 가입 조건에서 확인해 주세요." },
    { icon: "rosette-discount-check", title: "운영진이 승인해요",                    body: fixed ? "등록한 내용을 운영진이 한 분씩 확인하고 승인해요." : "등록한 사진·소개 글·신분증·직업 증명을 운영진이 한 분씩 확인하고 승인해요.",                                               push: PUSH_KIND.APPROVED },
    { icon: "adjustments-alt",        title: "선호 조건을 골라요",                   body: `원하는 분의 조건 중 꼭 지켜야 할 조건을 기본 ${PREF_PICK_LIMIT.DEFAULT}개 골라요. 따로 추가하면 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.`, note: "운영진은 고른 선호 조건을 모두 충족하는 분만 소개해요." },
    { icon: "mail-heart",             title: "운영진이 고른 소개가 도착해요",             body: `${fixed ? "소개 횟수 제한 없이," : "남은 소개 수에 맞춰"} 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요. 한꺼번에 쏟아지지 않아 한 분 한 분 천천히 볼 수 있어요.`,         note: "휴대폰 홈 화면에 앱처럼 설치하면 알림으로 바로 받아요.", push: PUSH_KIND.INTRODUCTION },
    { icon: "id-badge-2",             title: "프로필을 보고 마음을 정해요",              body: "사진, 기본 정보, 취미, 성격 및 연애관, 매력포인트, 만나고 싶은 분까지 보고 매칭 희망 또는 패스를 골라요.",                                           note: "학력·연봉·자산·자차·자가는 본인이 공개하기로 한 항목만 보여요." },
    { icon: "heart-plus",             title: "나를 선택한 분도 알려 드려요",             body: `상대가 먼저 나에게 매칭 희망을 보내면 알려 드려요. ${NO_REPLY_DAYS}일 안에 매칭 희망 또는 패스로 답해 주세요.`,                   note: "이 답은 내 소개 수를 쓰지 않아요.",            push: PUSH_KIND.CHOSEN_ME },
    { icon: "hearts",                 title: "서로 매칭 희망이 되면 매칭권",             body: fixed ? `두 분 모두 매칭을 희망하면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 각자 매칭권을 구매해요. ${OPEN_EVENT.planName}에는 매칭권이 포함되지 않아요.` : `두 분 모두 매칭을 희망하면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 각자 매칭권 옵션을 구매해요.`,                           push: PUSH_KIND.MUTUAL },
    { icon: "phone-call",             title: "연락처가 공개되고 만남으로",               body: "두 분의 매칭권이 확인되면 서로의 휴대폰 번호가 공개돼요. 이제 직접 연락해 만남을 정해요.",                                       push: PUSH_KIND.CONTACT_OPEN },
  ];

  // 운영진·강점·비교·심사·매너 문구의 원본은 brand-story.ts(랜딩과 같이 쓴다).
  const compare      = compareRows(startFee, fixed);
  const standards    = standardSteps(fixed);
  const manner       = mannerRules(fixed);

  // 가입 조건. 원본은 JOIN_AGE·JOIN_MIN_HEIGHT·REGION_OPTIONS·LIMITS(가입 화면·가입 API 가 같은 값으로 확인한다). 출생연도는 그림을 만드는 해 기준.
  const year       = new Date().getFullYear();
  const joinPeopleList = joinPeople((gender) => joinBirthYearText(gender, year));
  const joinDocs   = JOIN_DOCS;
  const privacy    = privacyItems(fixed);

  const faqs = [
    { q: fixed ? `${platform.name}에서 참여 신청했어요. 다음엔 뭘 하나요?` : `${platform.name}에서 구매했어요. 다음엔 뭘 하나요?`, a: `${fixed ? "참여를 확인한" : "구매를 확인한"} 운영진이 직접 연락드려 가입 방법과 이용 안내를 전해 드려요. 안내에 따라 프로필을 등록하면 심사 후 소개가 시작돼요.` },
    { q: "오프라인 로테이블과 무엇이 다른가요?",              a: "오프라인은 정해진 날 한 장소에서 여러 분과 직접 대화해요. 온라인은 시간과 장소에 얽매이지 않고, 같은 운영진이 조건에 맞는 분을 골라 프로필로 소개해요." },
    { q: "소개는 언제부터 받나요?",                       a: `가입 심사가 끝나면 소개가 시작돼요. ${openingNotice}` },
    { q: "소개는 어떻게 받나요?",                              a: `${fixed ? `${OPEN_EVENT.planName}은 소개 횟수 제한 없이` : "소개권에 포함된 인원만큼"}, 운영진이 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요. 새 소개가 도착하면 알림으로 알려 드려요.` },
    { q: "선호 조건은 몇 개까지 고를 수 있나요?",              a: fixed ? `${OPEN_EVENT.planName}으로 ${PREF_PICK_LIMIT.DEFAULT}개를 고를 수 있어요. 더 고르고 싶다면 가입 후 따로 추가할 수 있어요(최대 ${PREF_PICK_LIMIT.MAX}개).` : `기본 ${PREF_PICK_LIMIT.DEFAULT}개를 소개권과 관계없이 계속 써요. 더 고르고 싶다면 추가 옵션으로 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.` },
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
        { q: "결제 금액은 얼마인가요?",                a: `위 가격표의 ${platform.name} 판매가예요. 오픈 기간 이벤트 옵션은 한 분이 하나만 고를 수 있고, ${OPEN_EVENT.planName}은 한 계정에 한 번만 구매할 수 있어요.` },
        { q: "평생소개권은 정말 계속 소개받나요?",      a: `네. ${OPEN_EVENT.planName}은 소개 횟수 제한 없이 운영진이 계속 소개해요. 한 번에 최대 ${MAX_INTRODUCE}명씩, 선호 조건을 모두 충족하는 분이 있을 때 소개해요. 매칭권은 포함되지 않아요.` },
        { q: "소개권 말고 추가로 드는 비용이 있나요?", a: "가입과 심사, 소개를 받는 데는 소개권 외에 비용이 들지 않아요. 선호 조건을 더 고르고 싶을 때 '선호 조건 1개 추가'를, 서로 매칭 희망이 되어 연락처를 주고받을 때 매칭권을 구매해요." },
        { q: "소개권은 환불되나요?",                   a: REFUND_POLICY_TEXT },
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
    options,
    events,
    compare,
    crew:         CREW,
    ownStrengths: OWN_STRENGTHS,
    easyPoints:   EASY_POINTS,
    standards,
    manner,
    year,
    joinPeople: joinPeopleList,
    joinDocs,
    privacy,
    faqs,
  };
}
