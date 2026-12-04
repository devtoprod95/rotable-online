"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IntroProfileView } from "@/features/introduction/components/IntroProfileView";
import { primaryButtonClass, secondaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { MATCH_WISH_WARNING } from "@/features/payment/domain/match-ticket";
import { INTRO_RESPONSE, INTRO_RESPONSE_LABEL, type IntroResponse } from "@/features/payment/domain/payment";
import type { IntroProfile } from "@/features/introduction/server/repository";

/**
 * 답할 수 있는 프로필 카드(받은 소개·나를 선택한 분). 프로필을 보고 매칭 희망 또는 패스로 답한다. 답은 한 번만 할 수 있어 확인을 한 번 더 받고,
 * 매칭 희망을 누를 때는 서로 매칭 희망이 되면 매칭권을 사야만 계속 이용할 수 있다는 것을 분명히 알린다(MATCH_WISH_WARNING).
 * endpoint: 답을 보낼 주소(받은 소개 / 나를 선택한 분). locked: 매칭권 미구매로 묶여 답할 수 없음(버튼 대신 안내).
 * 상대가 탈퇴했으면(profile 이 null) "탈퇴 회원"으로 보여 주고, 목록에서 지우기(패스)만 할 수 있다.
 */
export function IntroductionCard({ id, profile, year, endpoint, locked = false, header }: { id: number; profile: IntroProfile | null; year: number; endpoint?: string; locked?: boolean; header?: ReactNode }) {
  const router                = useRouter();
  const [choice, setChoice]   = useState<IntroResponse | null>(null);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean; mutual: boolean } | null>(null);
  const toTop                 = useRef(false); // 답을 보낸 뒤 안내 모달을 닫으면 화면 맨 위로 올린다
  const root                  = useRef<HTMLDivElement>(null);
  const [inView, setInView]   = useState(false); // 이 카드가 지금 화면에 보이는가(넘기는 목록의 다른 카드는 잘려 보이지 않는다)

  // 답 버튼은 화면 아래에 떠 있는 막대로 보여 준다. 지금 보이는 카드 하나만 막대를 띄운다.
  // 넘기는 목록(Swiper)은 바깥을 잘라 내므로(overflow hidden) 옆 카드는 IntersectionObserver 에서 보이지 않는 것으로 잡힌다.
  useEffect(() => {
    const el = root.current;
    if (el === null) {
      return;
    }

    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  // 모달이 열려 있는 동안은 배경 스크롤이 잠겨(useBodyScrollLock) 있고, 닫힐 때 원래 위치로 돌아간다.
  // 그래서 모달이 닫힌 다음(잠금 해제 뒤)에 올린다. 같은 커밋에서 모달의 정리(위치 복원)가 이 효과보다 먼저 실행된다.
  useEffect(() => {
    if (toTop.current && notice === null) {
      toTop.current = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [notice]);

  async function send(response: IntroResponse) {
    setBusy(true);

    try {
      const res  = await fetch(endpoint ?? `/api/member/introductions/${id}/respond`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ response }) });
      const json = await res.json().catch(() => null);

      setChoice(null);
      toTop.current = res.ok;
      // 서로 매칭 희망이 되었는지는 서버가 알려 준다(나를 선택한 분에게 답했거나, 받은 소개에 답한 사이 상대가 먼저 나를 선택한 경우).
      setNotice({ message: json?.message ?? "처리하지 못했어요. 잠시 후 다시 시도해 주세요.", ok: res.ok, mutual: res.ok && json?.data?.mutual === true });
    } catch {
      setChoice(null);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false, mutual: false });
    } finally {
      setBusy(false);
    }
  }

  const isOk = choice === INTRO_RESPONSE.OK;

  const answer = locked ? (
    <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-center text-sm font-semibold text-zinc-500">매칭권을 구매해야 답할 수 있어요</p>
  ) : (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => setChoice(INTRO_RESPONSE.PASS)} className={secondaryButtonClass}>{INTRO_RESPONSE_LABEL[INTRO_RESPONSE.PASS]}</button>
      <button type="button" onClick={() => setChoice(INTRO_RESPONSE.OK)} className={primaryButtonClass}>💗 {INTRO_RESPONSE_LABEL[INTRO_RESPONSE.OK]}</button>
    </div>
  );
  const name = profile?.name ?? WITHDRAWN_NAME;

  return (
    <div ref={root} className="flex flex-col gap-4">
      {notice?.mutual ? (
        <ConfirmModal
          open
          icon="💌"
          title="서로 매칭 희망이 되었어요"
          message="서로 매칭 희망 탭에서 매칭권을 구매해 주세요."
          confirmText="탭으로 이동"
          cancelText="닫기"
          onConfirm={() => {
            // 매칭 탭의 숫자·목록은 같은 레이아웃이라 탭만 옮기면 다시 그려지지 않는다. 옮긴 뒤 새로 읽게 한다.
            setNotice(null);
            router.push("/matches/mutual");
            router.refresh();
          }}
          onClose={() => {
            setNotice(null);
            router.refresh();
          }}
        />
      ) : (
        <AlertModal
          open={notice !== null}
          icon={notice?.ok ? "💌" : "⚠️"}
          title={notice?.ok ? "답을 보냈어요" : "처리할 수 없어요"}
          message={notice?.message}
          onClose={() => {
            setNotice(null);
            router.refresh();
          }}
        />
      )}      <ConfirmModal
        open={choice !== null}
        icon={isOk ? "💗" : "🙅"}
        title={profile === null ? "이 소개를 목록에서 지울까요?" : isOk ? `${name}님께 매칭 희망을 보낼까요?` : `${name}님을 패스할까요?`}
        message={isOk ? MATCH_WISH_WARNING : "패스하면 이 분은 다시 볼 수 없어요."}
        confirmText={busy ? "처리 중…" : isOk ? "매칭 보내기" : "패스하기"}
        busy={busy}
        onConfirm={() => choice && void send(choice)}
        onClose={() => setChoice(null)}
      />

      {profile === null ? (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-xl" aria-hidden="true">👋</span>
            <div className="min-w-0 text-sm leading-relaxed">
              <p className="font-extrabold text-zinc-900">{WITHDRAWN_NAME}</p>
              <p className="text-zinc-700">소개해 드린 분이 탈퇴했어요. 이 소개는 더 진행할 수 없어요.</p>
            </div>
          </div>
          <button type="button" onClick={() => setChoice(INTRO_RESPONSE.PASS)} className={secondaryButtonClass}>목록에서 지우기</button>
        </>
      ) : (
        <>
          {header}
          <IntroProfileView profile={profile} year={year} actions={locked ? answer : undefined} />
          {locked ? null : <div className="h-20" aria-hidden="true" /> /* 떠 있는 답 막대에 프로필 끝이 가리지 않게 */}
          {!locked && inView && choice === null && notice === null ? createPortal(
            <div className="fixed inset-x-0 z-40 mx-auto w-full max-w-[480px] px-4" style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}>
              <div className="rounded-3xl border border-brand-100 bg-white/95 p-2 shadow-[0_8px_24px_-8px_rgba(255,45,138,0.45)] backdrop-blur">{answer}</div>
            </div>,
            document.body,
          ) : null}
        </>
      )}
    </div>
  );
}
