import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { DetailPageBuilder } from "@/features/marketing/components/DetailPageBuilder";
import { DEFAULT_DETAIL_PLATFORM, DETAIL_PLATFORM_KEYS, type DetailPlatform } from "@/features/marketing/domain/detail-page";
import { PREF_ITEMS } from "@/features/member/domain/pref-items";
import { getPlatformOptions } from "@/features/marketing/server/repository";
import { getLifetimePrice, listPlans } from "@/features/payment/server/repository";
import { pick } from "@/shared/lib/pagination";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "상세페이지 만들기" };

/** 프립·문토 등 판매 플랫폼에 올릴 상세페이지를 고치고 저장·불러오고 이미지로 내려받는다. 최고관리자만. */
export default function DetailPageAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="상세페이지 만들기" breadcrumb={[{ label: "운영" }, { label: "홍보" }, { label: "상세페이지 만들기" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <DetailPageBody searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function DetailPageBody({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage("super");

  const params   = await searchParams;
  const platform = pick(params.platform, DETAIL_PLATFORM_KEYS, DEFAULT_DETAIL_PLATFORM) as DetailPlatform;
  const saveId   = Number(params.saveId);
  const plans    = (await listPlans()).filter((p) => !p.unlimited); // 평생소개권은 이벤트 안내(OPEN_EVENT)로 따로 그린다

  return (
    <DetailPageBuilder
      initialPlatform={platform}
      initialSaveId={Number.isInteger(saveId) && saveId > 0 ? saveId : null}
      plans={plans.map((p) => ({ name: p.name, profileCount: p.profileCount }))}
      prefItems={PREF_ITEMS.map((item) => item.label)}
      fripOptions={await getPlatformOptions("frip")}
      year={new Date().getFullYear()}
      lifetimePrice={await getLifetimePrice()}
    />
  );
}
