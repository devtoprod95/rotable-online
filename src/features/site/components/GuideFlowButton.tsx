"use client";

import { useState } from "react";
import { AlertModal } from "@/shared/components/ui/Modal";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { OPEN_EVENT } from "@/features/payment/domain/payment";

/** 승인 이후 이용 순서. 홈의 [이렇게 진행돼요]를 누르면 모달로 보여 준다. tag 는 그 단계에서 알아 둘 키워드. */
const FLOW = [
  { title: "소개권 신청",    tag: "소개 수",       body: `오픈 기간에는 ${OPEN_EVENT.items.map((item) => item.name).join(" 또는 ")} 중 하나를 신청해 주세요. 운영진이 확인하고 소개권을 드려요.` },
  { title: "선호 조건 고르기", tag: "중요한 조건",   body: `내가 정한 선호 조건 중에서 가장 중요한 조건을 가진 개수만큼 골라 주세요. 기본 ${PREF_PICK_LIMIT.DEFAULT}개이고, 더 고르고 싶으면 따로 추가할 수 있어요.` },
  { title: "소개받기",      tag: "매칭 희망 · 패스", body: "운영진이 직접 고른 분을 소개해 드려요. '받은 소개'에서 프로필을 보고 마음에 들면 매칭 희망을 보내 주세요. 매칭 희망은 되돌릴 수 없어요. 소개 수를 모두 받으면 소개권을 다시 구매해 주세요." },
  { title: "서로 매칭 희망", tag: "매칭권 필수",     body: "두 분이 모두 매칭 희망하면 서로 매칭 희망이 돼요. 이때부터는 매칭권을 구매해야만 서비스를 계속 이용할 수 있어요. 상대가 나를 먼저 선택하면 '나를 선택한 분'에 알려 드려요." },
  { title: "매칭권 결제",    tag: "두 분 모두",      body: "'서로 매칭 희망' 탭에서 프립 또는 계좌이체로 매칭권을 구매하고, 카카오톡 오픈채팅에 입금자명과 구매한 상품(프립은 리뷰 인증)을 남겨 주세요. 운영진이 확인하면 매칭권을 드려요. 이미 가진 매칭권은 자동으로 쓰여요. 두 분 모두 매칭권이 확인되면 연락처가 공개돼요." },
  { title: "만남",        tag: "연락처 공개",      body: "두 분 모두 결제가 확인되면 서로의 휴대폰 번호가 공개돼요. 상대가 기한 안에 구매하지 않거나 정지·탈퇴하면 매칭권은 자동으로 돌려드려요. 소개권·매칭권 환불은 구매일로부터 30일 이내, 서비스 제공 전에만 가능해요." },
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

/** compact: 승인 완료 회원의 홈에서 헤더(로고) 바로 아래에 두는 알약 모양 배너. */
export function GuideFlowButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <AlertModal open={open} icon="🧭" title="이렇게 진행돼요" message={FLOW_VIEW} confirmText="확인했어요" onClose={() => setOpen(false)} />
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-jelly relative flex items-center gap-3 rounded-full px-4 py-2.5 text-left text-white transition active:scale-[0.98]"
        >
          <span className="absolute -right-0.5 -top-0.5 flex size-3" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-80" />
            <span className="relative inline-flex size-3 rounded-full bg-white" />
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-lg" aria-hidden="true">🧭</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold leading-tight">이렇게 진행돼요</span>
            <span className="block truncate text-[11px] font-semibold opacity-90">소개권부터 만남까지 6단계, 눌러서 확인해 보세요</span>
          </span>
          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-brand-600">보기 ›</span>
        </button>
      ) : (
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
          <span className="mt-0.5 block text-xs text-zinc-600">소개권부터 만남까지, 6단계로 알려 드려요</span>
        </span>
        <span className="shrink-0 rounded-full bg-brand-500 px-3 py-1.5 text-xs font-bold text-white">보기</span>
      </button>
      )}
    </>
  );
}
