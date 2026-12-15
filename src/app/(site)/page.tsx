import Link from "next/link";
import { connection } from "next/server";
import { OpeningNotice } from "@/features/introduction/components/OpeningNotice";
import { OfflinePromoCard } from "@/features/site/components/OfflinePromoCard";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/shared/components/Brand";
import { KakaoSupportButton } from "@/features/site/components/KakaoSupportButton";
import { PhotoSwiper, type SwipePhoto } from "@/features/member/components/PhotoSwiper";
import { ScrollJumpButtons } from "@/features/site/components/ScrollJumpButtons";
import { PublicHeader } from "@/features/site/components/PublicHeader";
import { MemberAware } from "@/features/site/components/MemberAware";
import { primaryButtonClass, secondaryButtonClass } from "@/shared/components/form-ui";
import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_POLICY, MATCH_TICKET_RETURN_NOTICE, MATCH_WISH_WARNING } from "@/features/payment/domain/match-ticket";
import { OPEN_EVENT, REFUND_POLICY_TEXT, lifetimeLabel } from "@/features/payment/domain/payment";
import { getLifetimePrice } from "@/features/payment/server/repository";
import { MAX_INTRODUCE, NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { GENDER, JOIN_MIN_HEIGHT, PREF_PICK_LIMIT, joinAgeText } from "@/features/member/domain/member-options";
import { SITE_DESCRIPTION, SITE_NAME, SITE_NAME_KO, getSiteUrl } from "@/features/site/domain/site";
import { BRIDGE, COMPARE_COST_LABEL, COMPARE_NOTE, CREW, DOCS_PRIVATE_NOTE, EASY_POINTS, JOIN_DOCS, KEEP_CHOSEN, OWN_STRENGTHS, PREF_STORY, WORRIES, commonNotices, compareRows, joinPeople, mannerRules, privacyItems, standardSteps } from "@/features/marketing/domain/brand-story";
import { PREF_ITEMS } from "@/features/member/domain/pref-items";
import { feeText } from "@/features/marketing/domain/detail-page";
import { FIRST_COME } from "@/features/marketing/domain/open-event-limit";
import { getOpenEventLimit } from "@/features/marketing/server/open-event";
import { ServiceScreens } from "@/features/marketing/components/ServiceScreens";
import { TrackVisit } from "@/features/marketing/components/TrackVisit";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph:  { url: "/", description: SITE_DESCRIPTION },
};

const BENEFITS = [
  {
    title: "생활 방식이 맞는 분을 만나고 싶어요",
    body:  "나이, 거주 지역, 흡연 여부 등 놓치고 싶지 않은 조건을 선호 조건으로 골라 주세요. 그 조건을 모두 충족하는 분만, 운영진이 두 분의 프로필을 함께 살펴 소개해요.",
  },
  {
    title: "누가 소개하는지 알고 싶어요",
    body:  "오프라인 로테이션 소개팅을 직접 운영하는 로테이블이 온라인 소개도 맡아요. 운영진이 가입할 때 사진과 소개 글을 읽고 한 분씩 심사해요.",
  },
  {
    title: "내 연락처는 신중하게 공개하고 싶어요",
    body:  "소개받은 분의 사진과 성격·매력포인트·만나고 싶은 분을 보고 매칭을 희망할지 결정해요. 두 분 모두 원하고 매칭권 결제까지 확인된 경우에만 연락처를 공개해요.",
  },
];

const STEPS = [
  { title: "프로필 작성",   body: "사진을 등록하고, 나의 성격과 매력포인트, 만나고 싶은 분을 적어 주세요." },
  { title: "가입 결과 확인", body: "운영진이 사진과 프로필을 검토해요. 심사 결과는 로그인한 뒤 확인할 수 있어요." },
  { title: "소개 받기",    body: `승인 후 소개권을 마련하고 선호 조건을 고르면, 운영진이 어울리는 분을 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요. 새 소개는 알림으로 알려 드려요.` },
  { title: "마음 표현하기",  body: `소개받은 분의 프로필을 보고 ${NO_REPLY_DAYS}일 안에 매칭 희망 또는 패스를 버튼 하나로 골라요. 나를 먼저 선택한 분에게 답할 때는 소개 수를 쓰지 않아요.` },
  { title: "만남 정하기",   body: `서로 매칭을 희망하면 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 각자 매칭권을 구매해요. 두 분의 결제가 확인되면 연락처가 공개돼요.` },
];

const FAQS = [
  {
    question: "오프라인 로테이블과 무엇이 다른가요?",
    answer:   "오프라인은 정해진 날 한 장소에 모여 여러 분과 직접 대화해요. 온라인은 시간과 장소에 얽매이지 않고, 운영진이 내 선호 조건에 맞는 분을 골라 프로필로 소개해요. 가입 심사와 소개는 오프라인 행사를 운영하는 같은 운영진이 맡아요.",
  },
  {
    question: "누가 가입할 수 있나요?",
    answer:   `서울·경기·인천에 사는 미혼(결혼 경험 없음)인 분이 신청할 수 있어요. 나이는 남자 ${joinAgeText(GENDER.MALE)}${JOIN_MIN_HEIGHT[GENDER.MALE] ? `(키 ${JOIN_MIN_HEIGHT[GENDER.MALE]}cm 이상)` : ""}, 여자 ${joinAgeText(GENDER.FEMALE)}예요. 운영진이 사진과 작성한 프로필을 확인한 뒤 가입 승인 여부를 안내해요.`,
  },
  {
    question: "가입할 때 무엇을 준비해야 하나요?",
    answer:   "본인 얼굴이 잘 보이는 사진 2장, 평소 스타일을 보여 주는 사진 2~4장, 그리고 성격 및 연애관·매력포인트·만나고 싶은 분 소개 글을 준비해 주세요. 다른 사람의 사진이나 정보는 등록할 수 없어요.",
  },
  {
    question: "가입이 승인되지 않으면 어떻게 하나요?",
    answer:   "로그인하면 심사 결과와 사유를 확인할 수 있어요. 사진이나 소개 글을 보완해 다시 심사를 요청할 수 있어요.",
  },
  {
    question: "가입 후 언제 소개받나요?",
    answer:   "가입 승인 후 소개권을 마련하고 선호 조건을 고르면 소개를 받을 수 있어요. 소개 시점은 조건과 소개 가능한 회원에 따라 달라져요.",
  },
  {
    question: "사진과 휴대폰 번호는 누구에게 보이나요?",
    answer:   "운영진이 가입 심사에 필요한 사진과 프로필을 확인해요. 회원에게는 소개받은 상대의 프로필만 보여요. 휴대폰 번호는 서로 매칭을 희망하고 두 분의 매칭권 결제가 확인됐을 때 상대에게 공개돼요.",
  },
  {
    question: "서로 매칭을 희망한 뒤에는 어떻게 되나요?",
    answer:   `두 분 모두 매칭권을 구매할 수 있어요. 매칭권이 확인되기 전에는 새 소개와 응답이 제한될 수 있어요. 서로 매칭 희망이 된 시점부터 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 결제하지 않으면 이용이 정지될 수 있어요. 정확한 기한은 매칭 화면에서 확인할 수 있어요.`,
  },
  {
    question: "저만 매칭권을 결제하면 어떻게 되나요?",
    answer:   `상대의 결제가 확인되기 전에는 연락처가 공개되지 않아요. ${MATCH_TICKET_RETURN_NOTICE}`,
  },
  {
    question: "결제를 취소하거나 환불받을 수 있나요?",
    answer:   `${REFUND_POLICY_TEXT} 서로 매칭 희망에 쓴 매칭권은 환불 대상이 아니지만, 상대가 사지 않아 연결되지 못하면 자동으로 되돌려드려요.`,
  },
];

const SECTIONS = [
  { id: "offline",      label: "오프라인" },
  { id: "crew",         label: "운영진" },
  { id: "why-rotable",  label: "소개 방식" },
  { id: "screens",      label: "서비스 화면" },
  { id: "safety",       label: "안심 장치" },
  { id: "join",         label: "가입 조건" },
  { id: "how-it-works", label: "이용 절차" },
  { id: "passes",       label: "비용 안내" },
  { id: "faq",          label: "가입 FAQ" },
];

/** 자동으로 넘기는 간격(밀리초). 사진은 짧게, 후기는 글을 읽을 수 있게 길게. */
const PHOTO_AUTOPLAY_MS  = 3500;
const REVIEW_AUTOPLAY_MS = 6000;

/** 오프라인 로테이블 현장 사진(rotable 오프라인 행사). 참가자 얼굴은 원본에서 가렸다. */
const ROTATION_PHOTOS: SwipePhoto[] = [5, 6, 1, 2, 3, 4].map((n) => ({ src: `/images/offline/rotation-${n}.jpg`, alt: "로테이블 1:1 로테이션 소개팅 현장. 테이블마다 두 사람이 마주 앉아 대화하고 있어요", caption: "1:1 로테이션 소개팅 현장 · 참가자 얼굴은 가렸어요" }));
const WINE_PHOTOS: SwipePhoto[]     = [1, 2].map((n) => ({ src: `/images/offline/wine-${n}.jpg`, alt: "로테이블 와인파티 현장. 여러 사람이 와인 잔을 두고 모여 대화하고 있어요", caption: "와인파티 현장 · 참가자 얼굴은 가렸어요" }));
const HERO_PHOTOS                   = [...ROTATION_PHOTOS.slice(0, 2), WINE_PHOTOS[1], ...ROTATION_PHOTOS.slice(2)];

/** 오프라인 행사 참가자 후기 캡처(rotable). 이름·프로필 사진은 원본에서 가렸다. 온라인 서비스 후기가 아니라는 것을 화면에 밝힌다. */
const REVIEW_PHOTOS: SwipePhoto[] = [10, 11, 12, 13, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ src: `/images/offline/review-${n}.jpg`, alt: `로테이블 오프라인 행사 참가자 후기 ${n}` }));

const OFFLINE_EVENTS = [
  {
    title:  "1:1 로테이션 소개팅",
    body:   "정해진 시간마다 자리를 바꿔 여러 분과 차례로 1:1 대화를 나눠요. 참가자 프로필과 매칭 결과는 휴대폰으로 확인해요.",
    photos: ROTATION_PHOTOS,
  },
  {
    title:  "와인파티",
    body:   "와인을 곁들여 여러 분과 편하게 어울리는 모임이에요. 운영진이 진행을 맡아 처음 온 분도 자연스럽게 대화할 수 있어요.",
    photos: WINE_PHOTOS,
  },
];

/** 운영진·강점·비교·심사·매너 문구의 원본은 brand-story.ts(판매 플랫폼 상세페이지와 같다). 사이트 가입은 신분증·직업 증명까지 받으므로 fixed=false. */
const COMPARE  = compareRows("", false); // 비용 줄의 로테이블 칸(가장 싼 상품 = 평생소개권)은 DB 가격이라 LifetimeFee 로 따로 그린다
const STANDARD = standardSteps(false);
const JOIN     = joinPeople(joinAgeText); // 랜딩은 해마다 바뀌는 출생연도 대신 나이로 적는다
const PRIVACY  = privacyItems(false);
const NOTICES  = [...commonNotices(false), MATCH_WISH_WARNING, ...MATCH_TICKET_POLICY];
const MANNER   = mannerRules(false);

/* 배경: 첫 화면(.bg-app)과 같은 느낌의 bg-section-soft 와 흰 배경을 번갈아 쓴다
   (오프라인 흰색 → 운영진 분홍 → 비교 흰색 → 소개 방식 분홍 → 안심 장치 흰색 → 이용 절차 분홍 → 비용 흰색 → FAQ 분홍 → 가입 흰색).
   간격 기준(모든 섹션 공통): 섹션 위아래 SECTION_SPACE, 제목 → 설명 LEAD(mt-3), 제목·설명 → 내용 BLOCK_GAP, 카드 사이 gap-4, 카드 안 CARD. */
const SECTION_SCROLL = "scroll-mt-[calc(8rem+env(safe-area-inset-top))] xl:scroll-mt-[calc(6.5rem+env(safe-area-inset-top))]";
const CONTENT_WIDTH  = "mx-auto w-full max-w-6xl px-4 sm:px-8";
const SECTION_SPACE  = "py-10 sm:py-12";
const BLOCK_GAP      = "mt-6";
const H2             = "text-3xl font-extrabold tracking-tight text-balance break-keep text-zinc-900 sm:text-4xl";
const LEAD           = "mt-3 max-w-2xl text-base leading-relaxed text-pretty break-keep text-zinc-600";
const CARD           = "rounded-3xl border border-brand-100 bg-white p-5 sm:p-6";

/**
 * 오픈 기간 이벤트의 선착순 문구(OPEN_EVENT_LIMIT 환경변수). 인원이 없으면 아무것도 그리지 않는다. 요청 때마다 읽는다(환경변수를 바꾸면 바로 반영).
 * banner = 이벤트 상자 안의 "선착순 N명" 강조(분홍 알약 + 마감되면 종료 안내), action = 회원가입 버튼 바로 위의 행동 유도 문구.
 * 모바일(375px): 알약과 문구가 줄바꿈되며 전체 폭을 쓴다.
 */
/**
 * 평생소개권 가격 표기. 가격의 원본은 DB ticket_plans.price(결제 설정에서 고친다). 빌드에는 DB 가 없어 요청 때 읽는다(Suspense 안에서 쓴다).
 * short = 비교표처럼 "5천원" 꼴, 아니면 "5,000원".
 */
async function LifetimeFee({ short = false, suffix = "" }: { short?: boolean; suffix?: string }) {
  await connection();
  const price = await getLifetimePrice();

  return <>{short ? feeText(price) : lifetimeLabel(price)}{suffix}</>;
}

async function FirstCome({ part }: { part: "banner" | "action" }) {
  await connection();

  const limit = getOpenEventLimit();
  if (limit === null) {
    return null;
  }

  return part === "banner" ? (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-white px-3 py-2 ring-1 ring-brand-200">
      <span className="rounded-full bg-gradient-to-r from-brand-500 to-brand-600 px-3 py-1 text-sm font-extrabold text-white">🔥 {FIRST_COME.badge(limit)}</span>
      <span className="text-sm font-bold break-keep text-brand-700">한정이에요. 마감되면 이벤트가 바로 종료돼요.</span>
    </p>
  ) : (
    <p className="mt-5 text-sm font-semibold leading-relaxed break-keep text-brand-700">⏰ {FIRST_COME.action(limit)}</p>
  );
}

/** 구조화 데이터(JSON-LD). 조직·웹사이트·FAQ. "<" 를 이스케이프해 문장 안의 글자가 script 를 닫지 못하게 한다. */
function jsonLd(): string {
  const url = getSiteUrl().origin;
  const data = [
    {
      "@context":   "https://schema.org",
      "@type":      "Organization",
      name:         SITE_NAME_KO,
      alternateName: [SITE_NAME, "로테이블 온라인", "Rotable"],
      url,
      logo:         `${url}/icon-512.png`,
      description:  SITE_DESCRIPTION,
      sameAs:       ["https://rotable.kr"], // 같은 운영진의 오프라인 로테이블(로테이션 소개팅) 사이트
    },
    {
      "@context":  "https://schema.org",
      "@type":     "Service",
      name:        `${SITE_NAME_KO} 온라인 소개팅`,
      serviceType: ["온라인 소개팅", "소개팅 주선", "로테이션 소개팅"],
      provider:    { "@type": "Organization", name: SITE_NAME_KO, url },
      areaServed:  ["서울", "경기", "인천"].map((name) => ({ "@type": "AdministrativeArea", name })),
      description: SITE_DESCRIPTION,
      url,
    },
    { "@context": "https://schema.org", "@type": "WebSite", name: `${SITE_NAME_KO} 온라인 소개팅`, alternateName: SITE_NAME, url, inLanguage: "ko-KR" },
    {
      "@context":  "https://schema.org",
      "@type":     "FAQPage",
      mainEntity:  FAQS.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
    },
  ];

  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default function Home() {
  return (
    <>
      <TrackVisit />
      {/* 검색엔진용 구조화 데이터: 서비스(조직·사이트)와 자주 묻는 질문. 화면에 보이는 FAQ 와 같은 문장을 쓴다(FAQS 한 곳). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd() }} />

      <PublicHeader sections={SECTIONS} />

      <main className="flex-1">
        <section aria-labelledby="hero-title" className={`${CONTENT_WIDTH} ${SECTION_SPACE} grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-12`}>
          <div className="min-w-0">
            {/* 검색어(온라인 소개팅)가 제목(h1)에 들어가도록 윗줄 문구를 h1 안에 둔다. 모양은 예전(작은 분홍 윗줄 + 큰 제목)과 같다. */}
            <h1 id="hero-title" className="max-w-xl">
              <span className="block text-sm font-bold break-keep text-brand-700 sm:text-base">로테이블 · 운영진이 직접 소개하는 온라인 소개팅</span>
              <span className="mt-3 block text-[clamp(2.1rem,5.2vw,4rem)] font-extrabold leading-[1.17] tracking-tight text-balance break-keep text-zinc-900">
                내 기준에 맞는 분을 <span className="text-brand-700">소개받아요</span>
              </span>
            </h1>
            <p className={`${LEAD} sm:text-lg`}>
              오프라인에서 로테이션 소개팅과 와인파티를 운영하는 로테이블이 프로필을 직접 확인하고 어울리는 분을 소개해요. 서로 만나고 싶은 마음이 들면 다음 단계로 이어져요.
            </p>
            {/* 응답 기한 규칙: 이용자에게는 "답장을 기다리다 지치지 않는다"는 장점이다. 첫 화면에서 한 줄로 알린다. */}
            <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-zinc-900 px-4 py-3 text-sm font-bold text-white">
              <span aria-hidden="true">⏱</span>
              <span>{NO_REPLY_DAYS}일 안에 답하지 않으면 자동 정지</span>
              <span className="text-brand-200">상대를 기다리게 하는 분은 남지 않아요</span>
            </p>
            {/* 오픈 기간 이벤트: 상품마다 칸을 나눠 이름과 가격을 크게 보여 준다. 모바일(375px)도 두 칸 나란히, 이름은 두 줄까지 접힌다. */}
            <div className="mt-6 rounded-3xl border-2 border-brand-300 bg-brand-50 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-500 px-3 py-1 text-sm font-extrabold text-white">🎁 {OPEN_EVENT.title}</span>
                <span className="text-sm font-bold break-keep text-brand-700">{OPEN_EVENT.period} · {OPEN_EVENT.items.length}가지 중 하나를 골라요</span>
              </div>
              <Suspense>
                <FirstCome part="banner" />
              </Suspense>
              <ol className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
                {OPEN_EVENT.items.map((item, index) => (
                  <li key={item.name} className="flex flex-col justify-between gap-2 rounded-2xl bg-white p-3 ring-1 ring-brand-200 sm:p-4">
                    <span className="flex items-start gap-2">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-extrabold text-brand-700" aria-hidden="true">{index + 1}</span>
                      <span className="text-sm font-bold leading-snug break-keep text-zinc-900 sm:text-base">{item.name}</span>
                    </span>
                    <span className="text-xl font-extrabold text-brand-700 sm:text-2xl">{item.label ?? <Suspense><LifetimeFee /></Suspense>}</span>
                  </li>
                ))}
              </ol>
            </div>
            {/* 오픈 초기 안내: 소개가 늦어질 수 있다(문구 원본 OPENING_NOTICE). 공개 페이지라 닫을 수 없다. */}
            <div className="mt-4"><OpeningNotice /></div>
            <Suspense>
              <FirstCome part="action" />
            </Suspense>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
              <MemberAware
                member={<Link href="/home" className={`${primaryButtonClass} text-center sm:w-auto sm:px-7`}>앱으로</Link>}
                guest={<Link href="/signup" className={`${primaryButtonClass} text-center sm:w-auto sm:px-7`}>회원가입</Link>}
              />
              <a href="#offline" className={`${secondaryButtonClass} sm:w-auto sm:px-7`}>오프라인 현장 보기</a>
            </div>
          </div>

          <PhotoSwiper
            photos={HERO_PHOTOS}
            priority
            autoplay={PHOTO_AUTOPLAY_MS}
            sizes="(min-width: 1152px) 540px, (min-width: 1024px) 48vw, (min-width: 640px) calc(100vw - 4rem), calc(100vw - 2rem)"
          />
        </section>

        <section id="offline" aria-labelledby="offline-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-white`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <p className="text-sm font-bold text-brand-700">오프라인 로테이블</p>
            <h2 id="offline-title" className={`mt-2 ${H2}`}>오프라인에서 먼저 만남을 이어 온 로테이블</h2>
            <p className={LEAD}>
              로테이블은 오프라인에서 1:1 로테이션 소개팅과 와인파티를 직접 운영하고 있어요. 참가자를 맞이하고 만남을 이어 온 그 운영진이 온라인 소개도 맡아요.
            </p>

            <div className={`${BLOCK_GAP} grid gap-4 md:grid-cols-2 [&>*]:min-w-0`}>
              {OFFLINE_EVENTS.map((event) => (
                <article key={event.title} className={`${CARD} min-w-0`}>
                  <h3 className="text-xl font-extrabold break-keep text-zinc-900">{event.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">{event.body}</p>
                  <div className="mt-4">
                    <PhotoSwiper photos={event.photos} autoplay={PHOTO_AUTOPLAY_MS} sizes="(min-width: 1152px) 520px, (min-width: 768px) 45vw, calc(100vw - 4.5rem)" />
                  </div>
                </article>
              ))}
            </div>

            <div className={BLOCK_GAP}>
              <h3 className="text-xl font-extrabold break-keep text-zinc-900">오프라인 행사 참가 후기</h3>
              <p className="mt-2 text-sm break-keep text-zinc-500">오프라인 행사에 참가한 분들이 남긴 실제 후기 캡처예요. 이름과 프로필 사진은 가렸어요.</p>
              <div className="mt-4 w-full min-w-0">
                <PhotoSwiper photos={REVIEW_PHOTOS} autoplay={REVIEW_AUTOPLAY_MS} ratio="aspect-[16/9]" fit="contain" perView={{ md: 2, lg: 3 }} sizes="(min-width: 1024px) 360px, (min-width: 768px) 45vw, calc(100vw - 2rem)" />
              </div>
            </div>

            {/* 현장 사진·후기를 본 바로 다음에 오프라인 신청으로 잇는다 */}
            <div className={BLOCK_GAP}>
              <OfflinePromoCard />
            </div>
          </div>
        </section>

        {/* 오프라인 → 온라인: 현장에서 지켜 온 기준. 모바일은 오프라인 위·온라인 아래로 쌓고, 데스크톱은 한 줄에 화살표로 잇는다 */}
        <section aria-labelledby="bridge-title" className="border-t border-brand-100 bg-white">
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="bridge-title" className={H2}>오프라인에서 지켜 온 기준, 온라인에서도 그대로예요</h2>
            <p className={LEAD}>화면 너머의 만남이라 더 신중하게. 현장에서 쌓아 온 운영 방식을 온라인 소개에 그대로 옮겼어요.</p>
            <ul className={`${BLOCK_GAP} flex flex-col gap-3`}>
              {BRIDGE.map((row) => (
                <li key={row.offline} className="grid gap-2 rounded-3xl border border-brand-100 bg-white p-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 sm:p-5">
                  <p className="text-base break-keep text-zinc-500"><span className="mr-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-600">오프라인</span>{row.offline}</p>
                  <span className="hidden text-brand-400 sm:block" aria-hidden="true">→</span>
                  <p className="text-base font-bold break-keep text-zinc-900"><span className="mr-2 rounded-full bg-brand-500 px-2 py-0.5 text-xs font-bold text-white">온라인</span>{row.online}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 운영진: 소개팅을 운영해 온 사람들이 서비스까지 직접 만들었다는 강점 */}
        <section id="crew" aria-labelledby="crew-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-section-soft`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <p className="text-sm font-bold text-brand-700">로테이블 운영진</p>
            <h2 id="crew-title" className={`mt-2 ${H2}`}>운영도, 개발도 로테이블이 직접 해요</h2>
            <p className={LEAD}>소개팅을 직접 운영해 온 사람들이 온라인 서비스까지 직접 만들었어요. 처음 심사부터 소개, 연락처 공개까지 같은 운영진이 맡아요.</p>
            <ul className={`${BLOCK_GAP} flex flex-wrap gap-2`}>
              {CREW.map((c) => <li key={c.title} className="rounded-full bg-white px-4 py-2 text-sm font-bold break-keep text-brand-700 ring-1 ring-brand-200">{c.title}</li>)}
            </ul>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {OWN_STRENGTHS.map((item, index) => (
                <article key={item.title} className={CARD}>
                  <p className="text-sm font-extrabold text-brand-500">{String(index + 1).padStart(2, "0")}</p>
                  <h3 className="mt-1 text-lg font-extrabold break-keep text-zinc-900 sm:text-xl">{item.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 비교표. 모바일(375px): 항목 이름을 위 한 줄로 두고, 아래에 세 방식을 세 칸으로 나란히(로테이블 칸 강조) */}
        <section aria-labelledby="compare-title" className="border-t border-brand-100 bg-white">
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="compare-title" className={H2}>비교해 보세요</h2>
            <div className={`${BLOCK_GAP} overflow-hidden rounded-3xl border border-brand-100`}>
              <div className="grid grid-cols-3 bg-brand-50 text-center text-xs font-bold text-zinc-600 sm:grid-cols-[8rem_1fr_1fr_1fr] sm:text-sm">
                <span className="hidden sm:block" />
                <span className="px-2 py-3">결혼정보회사</span>
                <span className="px-2 py-3">소개팅 앱</span>
                <span className="bg-brand-500 px-2 py-3 font-extrabold text-white">로테이블</span>
              </div>
              {COMPARE.map((row) => (
                <div key={row.label} className="grid grid-cols-3 border-t border-brand-100 text-center text-[13px] leading-snug break-keep sm:grid-cols-[8rem_1fr_1fr_1fr] sm:text-base">
                  <b className="col-span-3 bg-zinc-50 px-3 py-2 text-left text-sm font-extrabold text-zinc-900 sm:col-span-1 sm:bg-transparent sm:py-4 sm:text-center">{row.label}</b>
                  <span className="px-2 py-3 text-zinc-500 sm:py-4">{row.agency}</span>
                  <span className="px-2 py-3 text-zinc-500 sm:py-4">{row.app}</span>
                  <span className="bg-brand-50 px-2 py-3 font-extrabold text-brand-700 sm:py-4">{row.label === COMPARE_COST_LABEL ? <Suspense><LifetimeFee short suffix="부터" /></Suspense> : row.ours}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm break-keep text-zinc-500">{COMPARE_NOTE}</p>
          </div>
        </section>

        {/* 걱정과 답. 모바일은 한 줄에 하나, 데스크톱은 두 칸 */}
        <section aria-labelledby="worries-title" className="border-t border-brand-100 bg-section-soft">
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="worries-title" className={H2}>이런 걱정, 로테이블이 덜어 드려요</h2>
            <dl className={`${BLOCK_GAP} grid gap-4 sm:grid-cols-2`}>
              {WORRIES.map((w) => (
                <div key={w.q} className={CARD}>
                  <dt className="text-lg font-extrabold break-keep text-zinc-900">💭 {w.q}</dt>
                  <dd className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">{w.a[0]}<b className="text-brand-700">{w.a[1]}</b>{w.a[2]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="why-rotable" aria-labelledby="benefits-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-section-soft`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE} grid items-start gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12`}>
            <div>
              <h2 id="benefits-title" className={H2}>로테이블은 이렇게 소개해요</h2>
              {/* 선호 조건: 고를 수 있는 항목 전체(원본 PREF_ITEMS)와 개수 */}
              <div className={`mt-6 ${CARD}`}>
                <p className="text-sm font-bold text-brand-700">포기할 수 없는 조건, 꼭 맞춰서 소개해요</p>
                <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">{PREF_ITEMS.length}가지 조건 중 꼭 지킬 것을 골라요. 기본 {PREF_PICK_LIMIT.DEFAULT}개를 계속 쓰고, 따로 추가해 최대 {PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.</p>
                <ul className="mt-3 flex flex-wrap gap-2 text-sm font-semibold text-brand-700">
                  {PREF_ITEMS.map((item) => <li key={item.key} className="rounded-full bg-brand-50 px-3 py-2 ring-1 ring-brand-200">{item.label}</li>)}
                </ul>
                <p className="mt-4 rounded-2xl bg-brand-50 px-4 py-3 text-sm font-bold break-keep text-brand-700">✓ {PREF_STORY.ok}</p>
                <p className="mt-2 text-sm break-keep text-zinc-500">{PREF_STORY.caption}</p>
              </div>
            </div>
            <dl className="divide-y divide-brand-100">
              {BENEFITS.map((item) => (
                <div key={item.title} className="py-5 first:pt-0 last:pb-0">
                  <dt className="text-lg font-extrabold break-keep text-zinc-900 sm:text-xl">{item.title}</dt>
                  <dd className="mt-2 max-w-xl text-base leading-relaxed text-pretty break-keep text-zinc-600">{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 쉽고 깔끔한 이용(원본 EASY_POINTS, 상세페이지와 같다). 바로 아래 서비스 화면으로 보여 준다. 모바일은 한 줄에 하나, sm 두 칸, lg 네 칸 */}
        <section aria-labelledby="easy-title" className="border-t border-brand-100 bg-section-soft">
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <p className="text-sm font-bold text-brand-700">깔끔한 화면, 단순한 과정</p>
            <h2 id="easy-title" className={`mt-2 ${H2}`}>복잡한 건 운영진이, 회원님은 마음만 정하세요</h2>
            <p className={LEAD}>프로필을 넘겨 보고, 대화를 이어 가고, 약속을 조율하는 번거로움을 덜었어요. 화면은 깔끔하게, 과정은 단순하게 만들었어요.</p>
            <div className={`${BLOCK_GAP} grid gap-4 sm:grid-cols-2 lg:grid-cols-4`}>
              {EASY_POINTS.map((item, index) => (
                <article key={item.title} className={CARD}>
                  <p className="text-sm font-extrabold text-brand-500">{String(index + 1).padStart(2, "0")}</p>
                  <h3 className="mt-1 text-lg font-extrabold break-keep text-zinc-900">{item.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 서비스 화면 예시: 실제 화면과 같은 구성에 지어낸 값만 쓴다 */}
        <section id="screens" aria-labelledby="screens-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-white`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="screens-title" className={H2}>이렇게 소개받아요</h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-pretty break-keep text-zinc-600">꼭 지킬 조건을 직접 고르고, 두 분 모두 마음이 맞을 때만 연락처가 공개돼요.</p>
            <div className={BLOCK_GAP}>
              <ServiceScreens />
            </div>
            <p className="mt-6 text-center text-sm text-zinc-500">예시 화면이에요. 실제 회원 정보가 아니며, 번호도 가짜예요.</p>
          </div>
        </section>

        {/* 안심 장치: 가입 심사 단계 + 매너 관리. 모바일은 위아래로, 데스크톱은 두 칸 */}
        <section id="safety" aria-labelledby="safety-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-white`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="safety-title" className={H2}>믿을 수 있는 분만, 약속을 지키는 분만</h2>
            <p className={LEAD}>가입한 분을 운영진이 한 분씩 확인하고, 응답 기한과 이용 정지 규칙으로 성실한 회원만 남게 관리해요.</p>
            {/* 응답 기한 강조: 숫자를 크게. 모바일(375px)은 숫자 위, 설명 아래로 쌓이고 데스크톱은 숫자 왼쪽, 설명 오른쪽이다. */}
            <div className={`${BLOCK_GAP} flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-brand-500 to-brand-600 p-5 text-white shadow-[0_12px_32px_-12px_rgba(255,45,138,0.55)] sm:flex-row sm:items-center sm:gap-8 sm:p-7`}>
              <div className="shrink-0 text-center sm:text-left">
                <span className="block text-7xl font-extrabold leading-none sm:text-8xl">{NO_REPLY_DAYS}<span className="ml-1 text-3xl sm:text-4xl">일</span></span>
                <span className="mt-2 block text-sm font-bold text-brand-100">안에 답하지 않으면 정지</span>
              </div>
              <div>
                <h3 className="text-xl font-extrabold break-keep sm:text-2xl">상대를 기다리게 하는 분은 바로 정지해요</h3>
                <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-brand-50">
                  소개를 받거나 매칭 희망을 받으면 {NO_REPLY_DAYS}일 안에 &lsquo;매칭 희망&rsquo; 또는 &lsquo;패스&rsquo;로 답해야 해요. 기한이 지나면 시스템이 자동으로 이용을 정지해요. 가벼운 마음으로 소개를 받아 두고 상대를 기다리게 하는 분은 이곳에 남을 수 없어요. 그래서 내가 보낸 마음은 기약 없이 묻히지 않아요.
                </p>
              </div>
            </div>
            <div className={`mt-4 grid gap-4 lg:grid-cols-2`}>
              <article className={CARD}>
                <h3 className="text-xl font-extrabold break-keep text-zinc-900">가입 전 {STANDARD.length}단계 확인</h3>
                <ol className="mt-4 flex flex-col gap-4">
                  {STANDARD.map((step, index) => (
                    <li key={step.title} className="flex gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-500 text-sm font-extrabold text-white" aria-hidden="true">{index + 1}</span>
                      <div>
                        <p className="font-extrabold break-keep text-zinc-900">{step.title}</p>
                        <p className="mt-1 text-sm leading-relaxed text-pretty break-keep text-zinc-600">{step.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 text-sm break-keep text-zinc-500">신분증과 직업 증명은 운영진만 확인하고, 다른 회원에게는 보이지 않아요.</p>
              </article>
              <article className={`${CARD} bg-zinc-900`}>
                <h3 className="text-xl font-extrabold break-keep text-white">매너 관리</h3>
                <ul className="mt-4 flex flex-col gap-4">
                  {MANNER.map((rule) => (
                    <li key={rule.title}>
                      <p className="font-extrabold break-keep text-brand-200">{rule.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-pretty break-keep text-zinc-300">{rule.body}</p>
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* 가입 조건(남녀)과 준비물. 모바일은 남녀 카드를 위아래로, sm 이상 두 칸 */}
        <section id="join" aria-labelledby="join-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-white`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="join-title" className={H2}>이런 분이라면 함께할 수 있어요</h2>
            <p className={LEAD}>가입 전에 조건을 꼭 확인해 주세요. 조건에 맞지 않으면 가입이 승인되지 않아요.</p>
            <div className={`${BLOCK_GAP} grid gap-4 sm:grid-cols-2`}>
              {JOIN.map((p) => (
                <article key={p.gender} className={`${CARD} ${p.gender === GENDER.MALE ? "border-sky-200 bg-sky-50" : "border-rose-200 bg-rose-50"}`}>
                  <h3 className={`text-2xl font-extrabold ${p.gender === GENDER.MALE ? "text-sky-700" : "text-rose-700"}`}>{p.gender === GENDER.MALE ? "🙋‍♂️" : "🙋‍♀️"} {p.label}</h3>
                  <ul className="mt-3 flex flex-col gap-2">
                    {p.rules.map((rule) => <li key={rule} className="flex items-start gap-2 text-base font-semibold break-keep text-zinc-800"><span className="text-brand-500" aria-hidden="true">✓</span>{rule}</li>)}
                  </ul>
                </article>
              ))}
            </div>
            <h3 className="mt-8 text-xl font-extrabold break-keep text-zinc-900">가입할 때 준비해 주세요</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {JOIN_DOCS.map((doc) => (
                <li key={doc.title} className={CARD}>
                  <p className="font-extrabold break-keep text-zinc-900">{doc.title}</p>
                  <p className="mt-1 text-sm leading-relaxed break-keep text-zinc-600">{doc.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm break-keep text-zinc-500">{DOCS_PRIVATE_NOTE}</p>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="steps-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-section-soft`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="steps-title" className={H2}>가입부터 만남까지</h2>
            <ol className={`${BLOCK_GAP} grid gap-4 sm:grid-cols-2 lg:grid-cols-5`}>
              {STEPS.map((step, index) => (
                <li key={step.title} className={`${CARD} flex gap-3 lg:flex-col lg:gap-4`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-lg font-extrabold break-keep text-zinc-900">{step.title}</h3>
                    <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="passes" aria-labelledby="passes-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-white`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="passes-title" className={H2}>언제 비용이 드나요?</h2>
            <p className={LEAD}>프로필을 등록하고 가입 심사를 받는 데는 결제가 필요 없어요.</p>
            <div className={`${BLOCK_GAP} grid gap-4`}>
              <div className={`${CARD} border-brand-200`}>
                <p className="text-sm font-bold text-brand-700">{OPEN_EVENT.title} · {OPEN_EVENT.period}</p>
                <p className="mt-1 text-base font-semibold break-keep text-zinc-800">아래 {OPEN_EVENT.items.length}가지 중 하나를 골라요.</p>
                <ol className="mt-3 flex flex-col gap-3">
                  {OPEN_EVENT.items.map((item, index) => (
                    <li key={item.name}>
                      <h3 className="flex flex-wrap items-baseline gap-x-2 text-xl font-extrabold break-keep text-zinc-900">
                        <span>{index + 1}. {item.name}</span>
                        <span className="text-brand-700">{item.label ?? <Suspense><LifetimeFee /></Suspense>}</span>
                      </h3>
                      <p className="mt-1 text-base leading-relaxed break-keep text-zinc-600">{item.body}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <article className={CARD}>
                  <p className="text-sm font-bold break-keep text-brand-700">소개받고 싶을 때</p>
                  <h3 className="mt-2 text-2xl font-extrabold text-zinc-900">소개권</h3>
                  <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">
                    소개권에 따라 소개받을 인원이 달라져요. 선호 조건은 기본 {PREF_PICK_LIMIT.DEFAULT}개이고, 더 고르고 싶으면 따로 추가할 수 있어요. 가입이 승인되면 주문 화면에서 소개권 종류와 가격을 확인할 수 있어요.
                  </p>
                </article>
                <article className={CARD}>
                  <p className="text-sm font-bold break-keep text-brand-700">서로 만나고 싶을 때</p>
                  <h3 className="mt-2 text-2xl font-extrabold text-zinc-900">매칭권</h3>
                  <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">
                    두 분 모두 매칭을 희망한 경우에만 구매할 수 있어요. 각자 매칭권을 구매하고 운영진이 두 분의 구매를 확인하면 연락처를 공개해요.
                  </p>
                </article>
              </div>
              {/* 소개권이 끝나도 나를 선택한 분은 계속 온다: 구매를 망설이는 분께 가장 큰 장점이라 크게 강조한다 */}
              <div className="btn-jelly rounded-3xl p-5 text-white sm:p-7">
                <span className="rounded-full bg-white px-3 py-1 text-sm font-extrabold text-brand-600">💞 {KEEP_CHOSEN.tag}</span>
                <h3 className="mt-3 text-2xl font-extrabold break-keep sm:text-3xl">{KEEP_CHOSEN.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-white/95">{KEEP_CHOSEN.body[0]}<b>{KEEP_CHOSEN.body[1]}</b>{KEEP_CHOSEN.body[2]}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 개인정보 보호(원본 privacyItems, 상세페이지와 같다) */}
        <section aria-labelledby="privacy-title" className="border-t border-brand-100 bg-white">
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="privacy-title" className={H2}>내 정보는 이렇게 지켜요</h2>
            <p className={LEAD}>소개팅이라 내 정보가 더 조심스러운 거 알아요. 이것만은 꼭 지킬게요.</p>
            <div className={`${BLOCK_GAP} grid gap-4 lg:grid-cols-3`}>
              {PRIVACY.map((item) => (
                <article key={item.title} className={CARD}>
                  <h3 className="text-lg font-extrabold break-keep text-zinc-900">🔒 {item.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-pretty break-keep text-zinc-600">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-section-soft`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE} grid items-start gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12`}>
            <h2 id="faq-title" className={H2}>가입 전 궁금한 점</h2>
            <div>
              <div className="divide-y divide-brand-100 border-y border-brand-100">
                {FAQS.map((item) => (
                  <details key={item.question} className="group">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-4 font-bold break-keep text-zinc-900 [&::-webkit-details-marker]:hidden">
                      {item.question}
                      <span className="shrink-0 text-lg text-brand-700 group-open:rotate-45" aria-hidden="true">＋</span>
                    </summary>
                    <p className="pb-4 text-base leading-relaxed text-pretty break-keep text-zinc-600">{item.answer}</p>
                  </details>
                ))}
              </div>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <p className="text-base break-keep text-zinc-600">더 궁금한 점은 운영진에게 물어보세요.</p>
                <KakaoSupportButton outline className="sm:w-auto sm:shrink-0" />
              </div>
            </div>
          </div>
        </section>

        {/* 유의사항: 가입 조건·심사·매칭권 규칙(원본 commonNotices·MATCH_TICKET_POLICY) */}
        <section aria-labelledby="notice-title" className="border-t border-brand-100 bg-white">
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="notice-title" className={H2}>유의사항</h2>
            <ul className={`${BLOCK_GAP} flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-pretty break-keep text-zinc-600 sm:text-base`}>
              {NOTICES.map((text) => <li key={text}>{text}</li>)}
            </ul>
          </div>
        </section>

        <section aria-labelledby="signup-title" className="border-t border-brand-100 bg-white">
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <div className="card-soft rounded-3xl border border-brand-100 bg-white px-5 py-8 text-center sm:px-8 sm:py-10">
              <h2 id="signup-title" className={H2}>프로필부터 등록해 볼까요?</h2>
              <p className={`${LEAD} mx-auto`}>나를 소개하고, 만나고 싶은 분의 조건을 알려 주세요.</p>
              <MemberAware
                member={<Link href="/home" className={`${primaryButtonClass} mt-6 inline-flex justify-center sm:w-auto sm:px-8`}>앱으로</Link>}
                guest={<Link href="/signup" className={`${primaryButtonClass} mt-6 inline-flex justify-center sm:w-auto sm:px-8`}>회원가입</Link>}
              />
            </div>
          </div>
        </section>
      </main>

      <ScrollJumpButtons />

      {/* 모바일 하단 고정 버튼(로그인·회원가입). 화면을 내려도 계속 보인다. 넓은 화면은 상단 헤더에 있어 숨긴다. 아래 footer 는 이 버튼에 가리지 않게 여백을 둔다. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-100 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <div className="mx-auto max-w-md">
          <MemberAware
            member={<Link href="/home" className={`${primaryButtonClass} block py-3 text-center`}>앱으로</Link>}
            guest={
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" className={`${secondaryButtonClass} py-3`}>로그인</Link>
                <Link href="/signup" className={`${primaryButtonClass} py-3 text-center`}>회원가입</Link>
              </div>
            }
          />
        </div>
      </div>

      <footer className="border-t border-brand-100 bg-white pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-[env(safe-area-inset-bottom)]">
        <div className={`${CONTENT_WIDTH} flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-6`}>
          <Brand size={34} compact />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-500">
            <Link href="/terms" className="hover:text-brand-700">이용약관</Link>
            <Link href="/privacy" className="font-bold text-zinc-700 hover:text-brand-700">개인정보처리방침</Link>
            <span>© Rotable Online</span>
          </div>
        </div>
      </footer>
    </>
  );
}

