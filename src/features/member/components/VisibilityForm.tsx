"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { VisibilityFields } from "@/features/member/components/VisibilityFields";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal } from "@/shared/components/ui/Modal";

/** 내 정보의 프로필 공개 설정. 학력·연봉·자산 규모·자차·자가를 소개 상대에게 공개할지 항목마다 고른다. */
export function VisibilityForm({ initial }: { initial: string[] }) {
  const router                = useRouter();
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ ok: boolean; message: string } | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);

    try {
      const res  = await fetch("/api/member/visibility", { method: "PUT", body: new FormData(event.currentTarget) });
      const json = await res.json().catch(() => null);

      setNotice({ ok: res.ok, message: json?.message ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
    } catch {
      setNotice({ ok: false, message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card-soft flex flex-col gap-5 rounded-3xl bg-white p-5">
      <AlertModal
        open={notice !== null}
        icon={notice?.ok ? "🔒" : "⚠️"}
        title={notice?.ok ? "프로필 공개 설정을 저장했어요" : "저장할 수 없어요"}
        message={notice?.ok ? "앞으로 소개받는 분과 이미 소개된 분 모두 바뀐 설정대로 보여요." : notice?.message}
        onClose={() => {
          setNotice(null);
          router.refresh();
        }}
      />
      <VisibilityFields defaultValue={initial} showEditNote={false} />
      <button type="submit" disabled={busy} className={primaryButtonClass}>
        {busy ? "저장 중…" : "저장하기"}
      </button>
    </form>
  );
}
