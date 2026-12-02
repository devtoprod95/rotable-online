"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
import { FormField } from "@/components/admin/ui";
import { PREF_PICK_LIMIT } from "@/domain/member-options";

/** 가입 승인 + 선호 조건 최대 수 설정. 확인 모달을 거쳐 승인한다. */
export function ApproveForm({ memberId, name }: { memberId: number; name: string }) {
  const router                = useRouter();
  const [limit, setLimit]     = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConfirm(true);
  }

  async function approve() {
    setBusy(true);

    try {
      const res  = await fetch(`/api/admin/members/${memberId}/approve`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ limit: Number(limit) }),
      });
      const json = await res.json();

      setConfirm(false);
      if (!res.ok) {
        setError(json.message ?? "승인하지 못했어요. 다시 시도해 주세요.");

        return;
      }

      router.refresh();
    } catch {
      setConfirm(false);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card">
      <AdminAlert open={error !== null} title="승인할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AdminConfirm
        open={confirm}
        title={`${name}님을 승인할까요?`}
        message={`선호 조건을 최대 ${limit}개까지 고를 수 있게 돼요.`}
        confirmText={busy ? "승인 중…" : "승인"}
        busy={busy}
        onConfirm={approve}
        onClose={() => setConfirm(false)}
      />
      <div className="card-header">
        <h3 className="card-title">가입 승인</h3>
      </div>
      <div className="card-body">
        <FormField label="선호 조건 최대 수" hint={`회원이 홈에서 고를 수 있는 선호 조건의 개수예요. ${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX}개`}>
          <input
            type="number"
            inputMode="numeric"
            min={PREF_PICK_LIMIT.MIN}
            max={PREF_PICK_LIMIT.MAX}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            required
            className="form-control"
          />
        </FormField>
      </div>
      <div className="card-footer">
        <button type="submit" className="btn btn-primary w-100">
          승인하기
        </button>
      </div>
    </form>
  );
}
