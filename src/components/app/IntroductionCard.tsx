"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IntroProfileView } from "@/components/app/IntroProfileView";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form-ui";
import { AlertModal, ConfirmModal } from "@/components/ui/Modal";
import { WITHDRAWN_NAME } from "@/domain/member-options";
import { MATCH_WISH_WARNING } from "@/domain/match-ticket";
import { INTRO_RESPONSE, INTRO_RESPONSE_LABEL, type IntroResponse } from "@/domain/payment";
import type { IntroProfile } from "@/server/repositories/introduction";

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
      // endpoint 가 있는 곳은 나를 선택한 분이라, 매칭 희망하면 바로 서로 매칭 희망이 된다.
      setNotice({ message: json?.message ?? "처리하지 못했어요. 잠시 후 다시 시도해 주세요.", ok: res.ok, mutual: res.ok && response === INTRO_RESPONSE.OK && endpoint !== undefined });
    } catch {
      setChoice(null);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false, mutual: false });
    } finally {
      setBusy(false);
    }
  }

  const isOk = choice === INTRO_RESPONSE.OK;
  const name = profile?.name ?? WITHDRAWN_NAME;

  return (
    <div className="flex flex-col gap-4">
      {notice?.mutual ? (
        <ConfirmModal
          open
          icon="💌"
          title="서로 매칭 희망이 되었어요"
          message="서로 매칭 희망 탭에서 매칭권을 구매해 주세요."
          confirmText="탭으로 이동"
          cancelText="닫기"
          onConfirm={() => router.push("/matches/mutual")}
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
          <IntroProfileView profile={profile} year={year} />

          {locked ? (
            <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-center text-sm font-semibold text-zinc-500">매칭권을 구매해야 답할 수 있어요</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setChoice(INTRO_RESPONSE.PASS)} className={secondaryButtonClass}>{INTRO_RESPONSE_LABEL[INTRO_RESPONSE.PASS]}</button>
              <button type="button" onClick={() => setChoice(INTRO_RESPONSE.OK)} className={primaryButtonClass}>💗 {INTRO_RESPONSE_LABEL[INTRO_RESPONSE.OK]}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
