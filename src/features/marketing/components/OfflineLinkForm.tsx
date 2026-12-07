"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { FormField, Section } from "@/shared/components/admin/ui";
import { adminFetch } from "@/features/admin/lib/admin-fetch";
import { OFFLINE_EVENT_URL_MAX } from "@/features/marketing/domain/detail-page";

/**
 * 오프라인 홍보 링크(marketing_settings). 회원 화면(메인·로그인·홈·내 정보)의 [오프라인 일정 보기]가 이 주소를 연다.
 * 모바일: 입력칸 아래에 [열어 보기]·[저장] 버튼이 반씩(40px 이상). 데스크톱도 같은 배치(카드 아래 버튼).
 */
export function OfflineLinkForm({ url }: { url: string }) {
  const router              = useRouter();
  const [value, setValue]   = useState(url);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  async function save() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/marketing-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offlineEventUrl: value }) });
      const json = await res.json().catch(() => null);

      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } catch {
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      title="오프라인 홍보 링크"
      icon="glass-full"
      footer={
        <div className="d-flex gap-2">
          <a href={value} target="_blank" rel="noopener noreferrer" className={"btn flex-fill flex-md-grow-0" + (value.trim() === "" ? " disabled" : "")}>열어 보기</a>
          <button type="button" className="btn btn-primary flex-fill flex-md-grow-0" disabled={busy} onClick={save}>{busy ? "저장 중…" : "저장"}</button>
        </div>
      }
    >
      <FormField label="오프라인 로테이블 신청 주소" hint="회원 화면(메인·로그인·홈·내 정보)의 [오프라인 일정 보기]가 이 주소를 새 창으로 열어요. 비우면 홍보 카드가 사라져요.">
        <input type="url" className="form-control" inputMode="url" maxLength={OFFLINE_EVENT_URL_MAX} placeholder="https://www.frip.co.kr/products/..." value={value} onChange={(e) => setValue(e.target.value)} />
      </FormField>

      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "저장했어요" : "저장할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
    </Section>
  );
}
