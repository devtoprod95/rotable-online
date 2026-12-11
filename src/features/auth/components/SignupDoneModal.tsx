"use client";

import { ConfirmModal } from "@/shared/components/ui/Modal";
import { KAKAO_SUPPORT_URL } from "@/features/site/domain/site";

/**
 * 회원가입을 마친 뒤 보여 주는 안내. 오픈 이벤트 상품은 운영진이 오픈채팅방에서 확인하고 지급하므로,
 * 가입한 플랫폼·성함·고른 상품을 채팅방에 남겨 달라고 알리고 채팅방으로 바로 가는 버튼을 둔다.
 * 상품 이름은 적지 않고 "이벤트 상품"이라고만 안내한다. 바깥을 누르거나 [홈으로]를 눌러도 홈으로 간다.
 * 모바일(375px): 카드는 화면 폭에 맞고 내용이 길면 본문만 스크롤된다. 버튼 둘은 한 줄에 나란히(각 40px 이상).
 */
export function SignupDoneModal({ open, onGoHome }: { open: boolean; onGoHome: () => void }) {
  function goChat() {
    window.open(KAKAO_SUPPORT_URL, "_blank", "noopener,noreferrer");
    onGoHome();
  }

  return (
    <ConfirmModal
      open={open}
      icon="🎉"
      title="가입을 환영해요"
      confirmText="💬 오픈채팅방 가기"
      cancelText="홈으로"
      onConfirm={goChat}
      onClose={onGoHome}
      message={
        <>
          <span className="block text-sm">오픈채팅방에 아래 내용을 남겨 주세요.<br />확인 후 오픈 이벤트 상품을 지급해 드려요.</span>
          <span className="mt-4 block rounded-2xl bg-brand-50 px-4 py-3 text-left text-sm leading-relaxed text-zinc-700">
            <span className="block"><b className="text-brand-700">①</b> 가입한 플랫폼</span>
            <span className="block"><b className="text-brand-700">②</b> 성함</span>
            <span className="block"><b className="text-brand-700">③</b> 이벤트 상품</span>
          </span>
        </>
      }
    />
  );
}
