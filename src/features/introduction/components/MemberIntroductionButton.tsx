"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { IntroductionCandidatePicker, type IntroductionCandidateData } from "@/features/introduction/components/IntroductionCandidatePicker";
import { adminFetch } from "@/features/admin/lib/admin-fetch";
import type { ApiBody } from "@/shared/lib/api-response";

export function MemberIntroductionButton({ memberId, memberName }: { memberId: number; memberName: string }) {
  const trigger               = useRef<HTMLButtonElement>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData]       = useState<IntroductionCandidateData | null>(null);
  const [error, setError]     = useState<string | null>(null);

  function close() {
    setData(null);
    setError(null);
    trigger.current?.focus();
  }

  async function open() {
    if (loading) return;

    setLoading(true);
    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/introductions`, { cache: "no-store" });
      const json = await res.json().catch(() => null) as ApiBody<IntroductionCandidateData> | null;

      if (res.ok && json?.data) {
        setData(json.data);
      } else {
        setError(json?.message ?? "소개 후보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    } catch {
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div onClick={(event) => event.stopPropagation()}>
      <button ref={trigger} type="button" className="btn btn-outline-primary btn-sm text-nowrap" disabled={loading} aria-haspopup="dialog" onClick={open}>
        <i className="ti ti-heart-handshake me-1" aria-hidden="true" />
        {loading ? "불러오는 중…" : "소개하기"}
      </button>
      {data ? createPortal(
        <IntroductionCandidatePicker {...data} memberId={memberId} dialog={{ memberName, onClose: close }} />,
        document.body,
      ) : null}
      {error ? createPortal(
        <AdminAlert open title="소개 후보를 불러올 수 없어요" message={error} onClose={close} />,
        document.body,
      ) : null}
    </div>
  );
}
