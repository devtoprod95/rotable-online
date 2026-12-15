import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { FeedBuilder } from "@/features/marketing/components/FeedBuilder";
import { feedTopics } from "@/features/marketing/domain/feed";
import { getFeedStats } from "@/features/marketing/server/feed-stats";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "홍보 피드" };

/** 플랫폼(문토·프립 등)에 올릴 1080×1080 피드 이미지와 글을 주제별로 만든다. 최고관리자만. 현황 주제는 숫자가 쌓이면 열린다(feed.ts). */
export default function FeedPage() {
  return (
    <AdminPage title="홍보 피드" breadcrumb={[{ label: "운영" }, { label: "홍보" }, { label: "홍보 피드" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <FeedBody />
      </Suspense>
    </AdminPage>
  );
}

async function FeedBody() {
  await requireAdminPage("super");

  return <FeedBuilder topics={feedTopics(await getFeedStats())} />;
}
