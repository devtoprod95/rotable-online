import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getOpenEventItems } from "@/features/marketing/server/repository";
import { BackLink } from "@/shared/components/BackLink";
import { KakaoSupportButton } from "@/features/site/components/KakaoSupportButton";
import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_POLICY, MATCH_TICKET_RETURN_NOTICE } from "@/features/payment/domain/match-ticket";
import { OPEN_EVENT, formatPrice, TICKET_STATUS, TICKET_STATUS_LABEL, REFUND_POLICY_TEXT } from "@/features/payment/domain/payment";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";

export const metadata: Metadata = { title: "문의" };

async function EventAnswer() {
  await connection();
  const items = await getOpenEventItems();

  return (
    <>
      {OPEN_EVENT.period}으로 아래 중 하나를 골라요.
      {items.map((item, i) => <span key={item.key} className="mt-2 block">{i + 1}. {item.name} · {formatPrice(item.price)}<br />{item.body}</span>)}
      <span className="mt-2 block">가입한 플랫폼과 성함, 원하는 상품을 카카오톡 오픈채팅에 남겨 주세요. 운영진이 확인 후 넣어 드려요.</span>
    </>
  );
}

/** 자주 묻는 질문. 기한·개수·환불 규정(REFUND_POLICY)·매칭권 반환(MATCH_TICKET_RETURN_NOTICE) 문구는 서비스 상수를 그대로 읽어 다른 화면과 어긋나지 않게 한다. */
const FAQ_GROUPS = [
  {
    title: "이용 안내",
    items: [
      { q: "소개는 어떻게 받나요?", a: "가입 정보를 확인한 뒤, 선호 조건에 맞는 이성을 운영진이 직접 소개해 드려요." },
      { q: "서로 매칭 희망이 되면 어떻게 되나요?", a: `두 분 모두 매칭권을 구매하면 서로의 휴대폰 번호가 공개돼요. 서로 매칭 희망이 된 뒤 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권을 구매해야 서비스를 계속 이용할 수 있어요.` },
      { q: "사진은 누구에게 보이나요?", a: "소개받는 상대에게만 보여요. 다른 회원에게는 공개되지 않아요. 신분증과 직업 증명은 운영진만 확인해요." },
      { q: "가입 정보를 수정하고 싶어요.", a: "내 정보에서 프로필 사진, 소개 글, 선호 조건, 프로필 공개 설정을 직접 고칠 수 있어요. 그 밖의 정보(이름·출생연도·직업 등)는 문의로 알려 주세요." },
      { q: "오프라인 로테이블에도 참가할 수 있나요?", a: "네. 운영진이 직접 진행하는 1:1 로테이션 소개팅 또는 와인파티가 있어요. 일정과 신청은 프립의 오프라인 로테이블 페이지에서 볼 수 있어요(홈 아래 '오프라인 일정 보기')." },
    ],
  },
  {
    title: "결제 · 환불",
    items: [
      { q: "어떤 것을 결제하나요?", a: `소개를 받으려면 소개권이 필요해요. 서로 매칭을 희망한 뒤 보유한 매칭권이 없으면 따로 구매해요. 선호 조건은 기본 ${PREF_PICK_LIMIT.DEFAULT}개를 가지고 계속 쓰고, 더 고르고 싶으면 따로 추가할 수 있어요(최대 ${PREF_PICK_LIMIT.MAX}개). 가입과 심사에는 비용이 들지 않아요.` },
      { q: "어떻게 결제하나요?", a: "프립 또는 계좌이체로 구매할 수 있어요. 카카오톡 오픈채팅에 프립은 구매 뒤 리뷰 인증을, 계좌이체는 입금 뒤 입금자명과 구매한 상품을 남겨 주세요. 운영진이 확인하면 소개권·매칭권을 넣어 드려요. 구매 방법은 주문 탭과 매칭권 구매 화면에서도 안내해요." },
      { q: "결제했는데 아직 반영되지 않았어요.", a: "운영진이 입금(또는 프립 구매)을 직접 확인한 뒤 넣어 드려서 시간이 조금 걸릴 수 있어요. 카카오톡 오픈채팅에 입금자명과 구매한 상품을 남겼는지 확인해 주세요. 주문 탭에서 반영된 내역을 볼 수 있어요." },
      { q: `${OPEN_EVENT.title}는 무엇인가요?`, a: <Suspense><EventAnswer /></Suspense> },
      { q: "상대가 매칭권을 사지 않으면 제 매칭권은 어떻게 되나요?", a: `${MATCH_TICKET_RETURN_NOTICE} 환불이 아니라 쓴 매칭권을 되돌려드리는 것이라, 돌려받은 매칭권은 보유 매칭권으로 다시 쌓이고 주문 내역에 '매칭권 1회 돌려받음'으로 남아요.` },
      { q: "매칭권은 환불되나요?", a: `${REFUND_POLICY_TEXT} 서로 매칭 희망에 쓴 매칭권은 서비스가 제공된 것이라 환불 대상이 아니에요. 다만 상대가 매칭권을 사지 않아 연결되지 못하면, 쓴 매칭권을 자동으로 되돌려드려요(환불이 아니라 다시 쓸 수 있게 돌려드리는 거예요).` },
      { q: "매칭권을 구매하지 않으면 어떻게 되나요?", a: MATCH_TICKET_POLICY[0] },
      { q: "소개권은 환불되나요?", a: REFUND_POLICY_TEXT },
      { q: "환불은 어떻게 받나요?", a: `카카오톡 1:1 문의로 요청해 주세요. 운영진이 구매일(30일 이내)과 서비스 제공 여부를 확인한 뒤 환불을 진행해요. 임의로 취소하면 수수료가 발생할 수 있어요. 처리가 끝나면 주문 탭에서 '${TICKET_STATUS_LABEL[TICKET_STATUS.REFUNDED]}'로 바뀌어요.` },
    ],
  },
] as const;

export default function InquiryPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">문의</h1>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">자주 묻는 질문</h2>
        {FAQ_GROUPS.map((group) => (
          <div key={group.title} className="mt-4 first:mt-2">
            <h3 className="text-xs font-bold text-brand-600">{group.title}</h3>
            <div className="mt-1 divide-y divide-zinc-100">
              {group.items.map((faq) => (
                <details key={faq.q} className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-zinc-800">
                    {faq.q}
                    <span className="text-brand-500 transition group-open:rotate-45" aria-hidden="true">＋</span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-500">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">1:1 문의</h2>
        <p className="mt-1 text-sm text-zinc-500">가입, 소개, 결제·환불에 궁금한 점이 있으면 운영진에게 물어보세요.</p>
        <KakaoSupportButton className="mt-3" />
        <p className="mt-3 text-center text-sm text-zinc-500">
          <Link href="/terms" className="hover:text-brand-700">이용약관</Link> · <Link href="/privacy" className="font-bold text-zinc-700 hover:text-brand-700">개인정보처리방침</Link>
        </p>
      </section>

      <BackLink fallbackHref="/me" />
    </>
  );
}
