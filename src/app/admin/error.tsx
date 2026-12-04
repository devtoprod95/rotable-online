"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportClientError } from "@/features/system/lib/client-error";
import { AdminCenterShell } from "@/features/admin/components/AdminShell";

/** 관리자 화면을 그리다 예상하지 못한 오류가 나면 빈 화면 대신 이 화면을 보여 준다. (Next 16 은 reset 대신 retry) */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reportClientError(error, "admin"); // 운영진에게 알린다(고장이 아닌 오류는 거른다)
  }, [error]);

  return (
    <AdminCenterShell>
      <div className="empty">
        <p className="empty-title">문제가 생겼어요</p>
        <p className="empty-subtitle text-secondary">일시적인 오류예요. 다시 시도해 주세요. 계속되면 로그를 확인해 주세요.</p>
        <div className="empty-action d-flex gap-2 justify-content-center">
          <button type="button" className="btn btn-primary" onClick={() => retry()}>
            다시 시도
          </button>
          <Link href="/admin" className="btn">
            처음으로
          </Link>
        </div>
      </div>
    </AdminCenterShell>
  );
}
