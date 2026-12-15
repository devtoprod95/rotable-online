import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { ChatGuideBuilder } from "@/features/marketing/components/ChatGuideBuilder";
import { getPlatformOptions } from "@/features/marketing/server/repository";
import { getLifetimePrice } from "@/features/payment/server/repository";
import { getOpenEventLimit } from "@/features/marketing/server/open-event";
import { getGuideSiteUrl } from "@/features/site/domain/site";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "안내·초대 멘트" };

/** 프립·문토·네이버 채팅방 안내 멘트(안내 사이트·가입 조건)와 초대 멘트를 플랫폼별로 한 페이지에서 만든다. 최고관리자만. 선착순 인원은 환경변수 OPEN_EVENT_LIMIT 에서 읽는다. */
export default function ChatGuidePage() {
  return (
    <AdminPage title="안내·초대 멘트" breadcrumb={[{ label: "운영" }, { label: "홍보" }, { label: "안내·초대 멘트" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <ChatGuideBody />
      </Suspense>
    </AdminPage>
  );
}

async function ChatGuideBody() {
  await requireAdminPage("super");
  await connection(); // 올해(new Date)를 써서 가입 조건의 출생연도를 계산하므로 요청이 들어온 뒤에 계산한다(Cache Components)

  const [fripOptions, lifetimePrice] = await Promise.all([getPlatformOptions("frip"), getLifetimePrice()]);

  return <ChatGuideBuilder url={getGuideSiteUrl()} year={new Date().getFullYear()} limit={getOpenEventLimit()} fripOptions={fripOptions} lifetimePrice={lifetimePrice} />;
}
