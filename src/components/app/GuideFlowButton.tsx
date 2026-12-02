"use client";

import { useState } from "react";
import { AlertModal } from "@/components/ui/Modal";

/** 승인 이후 이용 순서. 홈의 [이렇게 진행돼요]를 누르면 모달로 보여 준다. tag 는 그 단계에서 알아 둘 키워드. */
const FLOW = [
  { title: "이용권 선택", tag: "이용권",       body: "이용권에 따라 운영진이 어울리는 분의 프로필을 정해진 수만큼 직접 소개해 드려요. 소개 수를 모두 받으면 다시 결제해 주세요." },
  { title: "소개받기",   tag: "OK · 패스",    body: "'새로 도착한 소개'에서 프로필을 확인하고, 마음에 들면 OK 를 보내 주세요." },
  { title: "서로 OK",   tag: "매칭권 필요",   body: "두 분이 모두 OK 하면 만남을 이어 갈 수 있어요. 상대가 나를 먼저 선택하면 '나를 선택한 분'에 알려 드려요." },
  { title: "매칭권 결제", tag: "계좌이체",     body: "안내된 계좌로 매칭권 금액을 보내고 '입금 완료'를 눌러 주세요. 운영진이 입금을 확인해요." },
  { title: "만남",     tag: "카카오톡 연결", body: "입금이 확인되면 운영진이 카카오톡 방을 열어 두 분을 연결해 드려요." },
] as const;

/**
 * 모달 본문. 모달이 본문을 <p> 로 감싸므로 안에는 span 만 쓴다(div·ol 은 잘못된 HTML 이 된다).
 * 단계마다 번호 원, 제목, 키워드 알약, 설명을 왼쪽 정렬로 보여 주고, 번호 원 사이를 세로선으로 잇는다.
 */
const FLOW_VIEW = (
  <span className="block text-left">
    {FLOW.map((item, index) => (
      <span key={item.title} className="relative flex gap-3 pb-5 last:pb-0">
        {index < FLOW.length - 1 ? <span className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-brand-100" aria-hidden="true" /> : null}
        <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-extrabold text-white">{index + 1}</span>
        <span className="block min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-base font-extrabold text-zinc-900">{item.title}</span>
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">{item.tag}</span>
          </span>
          <span className="mt-1 block text-sm leading-relaxed text-zinc-600">{item.body}</span>
        </span>
      </span>
    ))}
  </span>
);

export function GuideFlowButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <AlertModal open={open} icon="🧭" title="이렇게 진행돼요" message={FLOW_VIEW} confirmText="확인했어요" onClose={() => setOpen(false)} />
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative flex items-center gap-4 rounded-3xl border-2 border-brand-300 bg-brand-50 px-5 py-4 text-left shadow-[0_6px_20px_-8px_rgba(255,45,138,0.45)] transition active:scale-[0.99]"
      >
        {/* 눈에 잘 띄도록 오른쪽 위에 깜빡이는 점을 둔다 */}
        <span className="absolute -right-1 -top-1 flex size-3.5" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-400 opacity-75" />
          <span className="relative inline-flex size-3.5 rounded-full bg-brand-500" />
        </span>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-2xl" aria-hidden="true">🧭</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-extrabold text-brand-600">처음이라면 꼭 확인해 주세요</span>
          <span className="mt-0.5 block text-base font-extrabold text-zinc-900">이렇게 진행돼요</span>
          <span className="mt-0.5 block text-xs text-zinc-600">소개부터 만남까지, 5단계로 알려 드려요</span>
        </span>
        <span className="shrink-0 rounded-full bg-brand-500 px-3 py-1.5 text-xs font-bold text-white">보기</span>
      </button>
    </>
  );
}
