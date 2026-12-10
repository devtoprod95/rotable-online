import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { OfflineLinkForm } from "@/features/marketing/components/OfflineLinkForm";
import { getOfflineEventUrl } from "@/features/marketing/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "오프라인 주소 설정" };

/** 회원 화면 오프라인 주소 설정(최고관리자). 지금은 오프라인 로테이블 홍보 링크 하나. */
export default function AdminMarketingPage() {
  return (
    <AdminPage title="오프라인 주소 설정" breadcrumb={[{ label: "운영" }, { label: "홍보" }, { label: "오프라인 주소 설정" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <MarketingBody />
      </Suspense>
    </AdminPage>
  );
}

async function MarketingBody() {
  await requireAdminPage("super");

  return <OfflineLinkForm url={await getOfflineEventUrl()} />;
}
