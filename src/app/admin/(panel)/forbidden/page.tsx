import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage } from "@/shared/components/admin/ui";

export const metadata: Metadata = { title: "접근 권한 없음" };

/** 로그인은 했지만 이 화면을 볼 권한이 없을 때 보낸다. */
export default function AdminForbiddenPage() {
  return (
    <AdminPage title="접근 권한 없음" breadcrumb={[{ label: "접근 권한 없음" }]}>
      <div className="empty">
        <div className="empty-header">403</div>
        <p className="empty-title">이 페이지에 접근할 권한이 없어요</p>
        <p className="empty-subtitle text-secondary">필요하다면 최고관리자에게 권한을 요청해 주세요.</p>
        <div className="empty-action">
          <Link href="/admin" className="btn btn-primary">
            대시보드로
          </Link>
        </div>
      </div>
    </AdminPage>
  );
}
