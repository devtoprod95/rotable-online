import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/Brand";
import { KakaoSupportButton } from "@/components/KakaoSupportButton";
import { PublicHeader } from "@/components/PublicHeader";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form-ui";
import { MATCH_TICKET_DEADLINE_DAYS } from "@/domain/match-ticket";
import { PREF_PICK_LIMIT } from "@/domain/member-options";
import { SITE_DESCRIPTION } from "@/domain/site";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph:  { url: "/", description: SITE_DESCRIPTION },
};

const OPEN_EVENT_OFFER = `소개 8회 + 중요 조건 ${PREF_PICK_LIMIT.DEFAULT}개 선택 무료`;

const BENEFITS = [
  {
    title: "생활 방식이 맞는 분을 만나고 싶어요",
    body:  "나이, 거주 지역, 흡연 여부 등 놓치고 싶지 않은 조건을 골라 주세요. 운영진이 그 기준과 두 분의 프로필을 함께 살펴 소개해요.",
  },
  {
    title: "누가 소개하는지 알고 싶어요",
    body:  "오프라인 로테이션 소개팅을 직접 운영하는 로테이블이 온라인 소개도 맡아요. 운영진이 가입할 때 사진과 자기소개를 읽고 한 분씩 심사해요.",
  },
  {
    title: "내 연락처는 신중하게 공개하고 싶어요",
    body:  "소개받은 분의 사진과 자기소개를 보고 매칭을 희망할지 결정해요. 두 분 모두 원하고 매칭권 결제까지 확인된 경우에만 연락처를 공개해요.",
  },
];

const STEPS = [
  { title: "프로필 작성",   body: "사진과 자기소개를 등록하고, 어떤 분을 만나고 싶은지 알려 주세요." },
  { title: "가입 결과 확인", body: "운영진이 사진과 프로필을 검토해요. 심사 결과는 로그인한 뒤 확인할 수 있어요." },
  { title: "소개 받기",    body: "승인 후 이용권을 마련하고 중요 조건을 고르면, 운영진이 어울리는 분을 소개해요." },
  { title: "마음 표현하기",  body: "소개받은 분의 프로필을 보고 매칭 희망 또는 패스를 선택해요." },
  { title: "만남 정하기",   body: "서로 매칭을 희망하고 두 분의 매칭권 결제가 확인되면 연락처가 공개돼요." },
];

const FAQS = [
  {
    question: "누가 가입할 수 있나요?",
    answer:   "만 19세 이상이라면 가입을 신청할 수 있어요. 운영진이 사진과 작성한 프로필을 확인한 뒤 가입 승인 여부를 안내해요.",
  },
  {
    question: "가입할 때 무엇을 준비해야 하나요?",
    answer:   "본인 얼굴이 잘 보이는 사진 2장, 평소 스타일을 보여 주는 사진 2~4장, 그리고 자기소개를 준비해 주세요. 다른 사람의 사진이나 정보는 등록할 수 없어요.",
  },
  {
    question: "가입이 승인되지 않으면 어떻게 하나요?",
    answer:   "로그인하면 심사 결과와 사유를 확인할 수 있어요. 사진이나 자기소개를 보완해 다시 심사를 요청할 수 있어요.",
  },
  {
    question: "가입 후 언제 소개받나요?",
    answer:   "가입 승인 후 이용권을 마련하고 중요 조건을 고르면 소개를 받을 수 있어요. 소개 시점은 조건과 소개 가능한 회원에 따라 달라져요.",
  },
  {
    question: "사진과 휴대폰 번호는 누구에게 보이나요?",
    answer:   "운영진이 가입 심사에 필요한 사진과 프로필을 확인해요. 회원에게는 소개받은 상대의 프로필만 보여요. 휴대폰 번호는 서로 매칭을 희망하고 두 분의 매칭권 결제가 확인됐을 때 상대에게 공개돼요.",
  },
  {
    question: "서로 매칭을 희망한 뒤에는 어떻게 되나요?",
    answer:   `두 분 모두 매칭권을 구매할 수 있어요. 입금 확인 전에는 새 소개와 응답이 제한될 수 있어요. 서로 매칭 희망이 된 시점부터 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 결제하지 않으면 이용이 정지될 수 있어요. 정확한 기한은 매칭 화면에서 확인할 수 있어요.`,
  },
  {
    question: "저만 매칭권을 결제하면 어떻게 되나요?",
    answer:   "상대의 결제가 확인되기 전에는 연락처가 공개되지 않아요. 상대가 결제하지 않거나 탈퇴해 매칭이 진행되지 못하면, 결제가 확인된 분에게 매칭권 결제 금액을 환불해 드려요.",
  },
  {
    question: "결제를 취소하거나 환불받을 수 있나요?",
    answer:   "이용권이나 매칭권을 취소하거나 환불받고 싶다면 카카오톡 1:1 문의에 주문 내역을 알려 주세요. 이용 내역과 관계 법령에 따라 처리 방법을 안내해요. 법령에 따른 청약철회 권리는 별도로 적용돼요.",
  },
];

const SECTIONS = [
  { id: "why-rotable",  label: "소개 방식" },
  { id: "how-it-works", label: "이용 절차" },
  { id: "passes",       label: "비용 안내" },
  { id: "faq",          label: "가입 FAQ" },
];

const SECTION_SCROLL = "scroll-mt-[calc(8rem+env(safe-area-inset-top))] md:scroll-mt-[calc(6.5rem+env(safe-area-inset-top))]";
const CONTENT_WIDTH  = "mx-auto w-full max-w-6xl px-4 sm:px-8";
const SECTION_SPACE  = "py-10 sm:py-12 lg:py-16";

export default function Home() {
  return (
    <>
      <Suspense>
        <MemberRedirect />
      </Suspense>

      <PublicHeader sections={SECTIONS} />

      <main className="flex-1">
        <section aria-labelledby="hero-title" className={`${CONTENT_WIDTH} ${SECTION_SPACE} grid items-center gap-6 lg:grid-cols-[1fr_1.02fr] lg:gap-12`}>
          <div>
            <p className="mb-3 text-sm font-bold break-keep text-brand-700 sm:mb-4 sm:text-base">운영진이 직접 소개하는 온라인 소개팅</p>
            <h1 id="hero-title" className="max-w-xl text-[clamp(2.1rem,5.2vw,4rem)] font-extrabold leading-[1.17] tracking-tight text-balance break-keep text-zinc-900">
              내 기준에 맞는 분을 <span className="text-brand-700">소개받아요</span>
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-pretty break-keep text-zinc-600 sm:text-lg">
              오프라인 로테이션 소개팅을 운영하는 로테이블이 프로필을 직접 확인하고 어울리는 분을 소개해요. 서로 만나고 싶은 마음이 들면 다음 단계로 이어져요.
            </p>
            <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-brand-200 bg-white px-4 py-3 text-sm text-zinc-600">
              <strong className="font-extrabold break-keep text-brand-700">{OPEN_EVENT_OFFER}</strong>
              <span className="break-keep">오픈 기념 · 대상 회원은 가입 승인 시 지급</span>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-6 sm:flex">
              <Link href="/signup" className={`${primaryButtonClass} text-center sm:w-auto sm:px-7`}>회원가입</Link>
              <a href="#how-it-works" className={`${secondaryButtonClass} sm:w-auto sm:px-7`}>이용 절차 보기</a>
            </div>
          </div>

          <figure>
            <div className="card-soft relative aspect-[5/4] overflow-hidden rounded-3xl bg-brand-100 sm:aspect-[6/5] lg:aspect-square">
              <Image
                src="/images/rotable-first-date.jpg"
                alt="카페 테이블에서 웃으며 대화하는 두 사람"
                fill
                loading="eager"
                fetchPriority="high"
                sizes="(min-width: 1152px) 520px, (min-width: 1024px) 46vw, (min-width: 640px) calc(100vw - 4rem), calc(100vw - 2rem)"
                className="object-cover object-[50%_46%]"
              />
            </div>
            <figcaption className="mt-2 text-right text-xs text-zinc-500">만남을 연출한 이미지예요.</figcaption>
          </figure>
        </section>

        <section id="why-rotable" aria-labelledby="benefits-title" className={`${SECTION_SCROLL} border-t border-brand-100 bg-white`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE} grid items-start gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12`}>
            <div>
              <h2 id="benefits-title" className="text-3xl font-extrabold tracking-tight text-balance break-keep text-zinc-900 sm:text-4xl">
                로테이블은 이렇게 소개해요
              </h2>
              <div className="mt-4 rounded-3xl border border-brand-100 bg-brand-50 p-4 sm:mt-5 sm:p-5">
                <p className="text-sm font-bold text-brand-700">중요하게 보는 조건 예시</p>
                <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold text-zinc-700">
                  <span className="rounded-full bg-white px-3 py-2">가까운 지역</span>
                  <span className="rounded-full bg-white px-3 py-2">선호하는 나이대</span>
                  <span className="rounded-full bg-white px-3 py-2">비흡연</span>
                </div>
              </div>
            </div>
            <dl className="divide-y divide-brand-100">
              {BENEFITS.map((item) => (
                <div key={item.title} className="py-4 first:pt-0 last:pb-0 sm:py-5">
                  <dt className="text-lg font-extrabold break-keep text-zinc-900 sm:text-xl">{item.title}</dt>
                  <dd className="mt-2 max-w-xl text-base leading-relaxed text-pretty break-keep text-zinc-600">{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="steps-title" className={`${SECTION_SCROLL} ${CONTENT_WIDTH} ${SECTION_SPACE}`}>
          <h2 id="steps-title" className="text-3xl font-extrabold tracking-tight text-balance break-keep text-zinc-900 sm:text-4xl">가입부터 만남까지</h2>
          <ol className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3 rounded-3xl border border-brand-100 bg-white p-4 sm:p-5 lg:flex-col lg:gap-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-lg font-extrabold break-keep text-zinc-900">{step.title}</h3>
                  <p className="mt-1.5 text-base leading-relaxed text-pretty break-keep text-zinc-600">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="passes" aria-labelledby="passes-title" className={`${SECTION_SCROLL} border-y border-brand-100 bg-brand-50/60`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE}`}>
            <h2 id="passes-title" className="text-3xl font-extrabold tracking-tight text-balance break-keep text-zinc-900 sm:text-4xl">언제 비용이 드나요?</h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-pretty break-keep text-zinc-600">
              프로필을 등록하고 가입 심사를 받는 데는 결제가 필요 없어요.
            </p>
            <div className="mt-5 rounded-2xl border border-brand-200 bg-white p-4 sm:p-5">
              <p className="text-sm font-bold text-brand-700">오픈 기념 이벤트</p>
              <h3 className="mt-1 text-xl font-extrabold break-keep text-zinc-900">{OPEN_EVENT_OFFER}</h3>
              <p className="mt-2 text-base leading-relaxed break-keep text-zinc-600">
                가입 승인 시 이벤트가 적용되면 첫 Basic 이용권을 한 번 무료로 드려요. 소개를 8회 받을 수 있고, 지역이나 흡연 여부 등 원하는 선호 조건 중 {PREF_PICK_LIMIT.DEFAULT}개를 중요 조건으로 고를 수 있어요. 서로 매칭을 희망한 뒤 구매하는 매칭권은 별도예요.
              </p>
            </div>
            <div className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-2 sm:gap-4">
              <article className="rounded-3xl border border-brand-100 bg-white p-5 sm:p-7">
                <p className="text-sm font-bold break-keep text-brand-700">소개받고 싶을 때</p>
                <h3 className="mt-2 text-2xl font-extrabold text-zinc-900">이용권</h3>
                <p className="mt-3 text-base leading-relaxed text-pretty break-keep text-zinc-600">
                  이용권에 따라 소개받을 인원과 고를 수 있는 중요 조건 수가 달라져요. 가입이 승인되면 주문 화면에서 이용권 종류와 가격을 확인할 수 있어요.
                </p>
              </article>
              <article className="rounded-3xl border border-brand-100 bg-white p-5 sm:p-7">
                <p className="text-sm font-bold break-keep text-brand-700">서로 만나고 싶을 때</p>
                <h3 className="mt-2 text-2xl font-extrabold text-zinc-900">매칭권</h3>
                <p className="mt-3 text-base leading-relaxed text-pretty break-keep text-zinc-600">
                  두 분 모두 매칭을 희망한 경우에만 구매할 수 있어요. 각자 매칭권을 구매하고 운영진이 두 분의 입금을 확인하면 연락처를 공개해요.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-title" className={`${SECTION_SCROLL} bg-white`}>
          <div className={`${CONTENT_WIDTH} ${SECTION_SPACE} grid items-start gap-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12`}>
            <div>
              <h2 id="faq-title" className="text-3xl font-extrabold tracking-tight text-balance break-keep text-zinc-900 sm:text-4xl">가입 전 궁금한 점</h2>
            </div>
            <div>
              <div className="divide-y divide-brand-100 border-y border-brand-100">
                {FAQS.map((item) => (
                  <details key={item.question} className="group">
                    <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-3 font-bold break-keep text-zinc-900 [&::-webkit-details-marker]:hidden">
                      {item.question}
                      <span className="shrink-0 text-lg text-brand-700 group-open:rotate-45" aria-hidden="true">＋</span>
                    </summary>
                    <p className="pb-4 text-base leading-relaxed text-pretty break-keep text-zinc-600">{item.answer}</p>
                  </details>
                ))}
              </div>
              <div className="mt-6 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-6">
                <p className="mb-8 text-base break-keep text-zinc-600 sm:mb-0">더 궁금한 점은 운영진에게 물어보세요.</p>
                <KakaoSupportButton outline className="sm:w-auto sm:shrink-0" />
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="signup-title" className="bg-white">
          <div className={`${CONTENT_WIDTH} pb-10 sm:pb-12 lg:pb-16`}>
            <div className="rounded-3xl border border-brand-100 bg-brand-50 px-5 py-7 text-center sm:px-8 sm:py-9">
              <h2 id="signup-title" className="text-3xl font-extrabold tracking-tight text-balance break-keep text-zinc-900 sm:text-4xl">프로필부터 시작해 볼까요?</h2>
              <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-pretty break-keep text-zinc-600">나를 소개하고, 만나고 싶은 분의 조건을 알려 주세요.</p>
              <Link href="/signup" className={`${primaryButtonClass} mt-5 inline-flex justify-center sm:w-auto sm:px-8`}>회원가입</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-brand-100 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className={`${CONTENT_WIDTH} flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4`}>
          <Brand size={34} compact />
          <p className="text-sm text-zinc-500">© Rotable Online</p>
        </div>
      </footer>
    </>
  );
}

async function MemberRedirect() {
  if (await getCurrentMember() !== null) {
    redirect("/home");
  }

  return null;
}
