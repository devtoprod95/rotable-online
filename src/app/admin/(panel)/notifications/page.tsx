import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPushList } from "@/features/push/components/AdminPushList";
import { MEMBER_PUSH_LIST_LIMIT } from "@/features/push/domain/push-inbox";
import { listAdminPush } from "@/features/push/server/admin-push-repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";

export const metadata: Metadata = { title: "알림 목록" };

/** 로그인한 관리자가 받은 푸시 알림 목록(최신순, 모든 관리자). 앱 아이콘 숫자 뱃지는 여기서 읽지 않은 알림 수다. */
export default function AdminNotificationsPage() {
  return (
    <AdminPage title="알림 목록" breadcrumb={[{ label: "기타" }, { label: "알림 목록" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <Body />
      </Suspense>
    </AdminPage>
  );
}

async function Body() {
  const admin = await requireAdminPage(null);
  const items = await listAdminPush(admin.adminId, MEMBER_PUSH_LIST_LIMIT);

  return <AdminPushList items={items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))} />;
}
