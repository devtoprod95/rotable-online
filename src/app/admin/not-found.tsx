import Link from "next/link";
import { AdminCenterShell } from "@/features/admin/components/AdminShell";

/** 관리자 화면에서 없는 주소·회원·관리자·권한을 열었을 때. */
export default function AdminNotFound() {
  return (
    <AdminCenterShell>
      <div className="empty">
        <div className="empty-header">404</div>
        <p className="empty-title">페이지를 찾을 수 없어요</p>
        <p className="empty-subtitle text-secondary">주소가 바뀌었거나 없는 항목이에요.</p>
        <div className="empty-action">
          <Link href="/admin" className="btn btn-primary">
            처음으로
          </Link>
        </div>
      </div>
    </AdminCenterShell>
  );
}
