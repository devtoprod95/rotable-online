import type { Metadata } from "next";
import { BackLink } from "@/components/app/BackLink";

export const metadata: Metadata = { title: "문의" };

const FAQS = [
  { q: "소개는 어떻게 받나요?", a: "가입 정보를 확인한 뒤, 선호 조건에 맞는 이성을 운영진이 직접 소개해 드려요." },
  { q: "서로 매칭 희망이 되면 어떻게 되나요?", a: "두 분 모두 매칭권을 구매하면 운영진이 카카오톡 방을 열어 연결해 드려요. 서로 매칭 희망이 된 뒤에는 매칭권을 구매해야만 서비스를 계속 이용할 수 있어요. 상대가 끝내 구매하지 않으면 매칭권은 환불해 드려요." },
  { q: "사진은 누구에게 보이나요?", a: "소개받는 상대에게만 보여요. 다른 회원에게는 공개되지 않아요." },
  { q: "가입 정보를 수정하고 싶어요.", a: "수정 기능을 준비 중이에요. 급하면 문의로 알려 주세요." },
];

export default function InquiryPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">문의</h1>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">자주 묻는 질문</h2>
        <div className="mt-2 divide-y divide-zinc-100">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-zinc-800">
                {faq.q}
                <span className="text-brand-500 transition group-open:rotate-45" aria-hidden="true">＋</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-zinc-500">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">1:1 문의</h2>
        <p className="mt-1 text-sm text-zinc-500">문의 접수 방법은 준비 중이에요. 곧 이곳에서 안내해 드릴게요.</p>
      </section>

      <BackLink fallbackHref="/me" />
    </>
  );
}
