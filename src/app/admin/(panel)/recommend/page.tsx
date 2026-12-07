import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { RecommendSettingsForm } from "@/features/introduction/components/RecommendSettingsForm";
import { RECOMMEND_MIN, MAX_INTRODUCE } from "@/features/introduction/domain/introduction-rules";
import { formatDateTime } from "@/shared/lib/format-date";
import { getRecommendSettings } from "@/features/introduction/server/recommend-settings";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "추천 설정" };

/** 소개 추천 로직 보기·설정. 소개 권한이 있으면 보고, 최고관리자만 고친다. 설명 원본은 docs/product/introduction-logic.md */
export default function AdminRecommendPage() {
  return (
    <AdminPage title="추천 설정" breadcrumb={[{ label: "회원 · 소개" }, { label: "추천 설정" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <RecommendBody />
      </Suspense>
    </AdminPage>
  );
}

async function RecommendBody() {
  const admin    = await requireAdminPage(ADMIN_PAGE.INTRODUCE);
  const settings = await getRecommendSettings();

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body">
          <h3 className="card-title mb-2">추천은 이렇게 해요</h3>
          <ul className="mb-0">
            <li>후보: 승인 완료된 이성 회원 중 서로 소개 기록이 없는 분. 이용권은 보지 않아요(소개받는 쪽은 이용권 없이도 답하고 매칭권을 살 수 있어요). 매칭권 미구매로 묶인 분은 빠져요.</li>
            <li>추천 인원: 남은 소개 수의 절반(올림), 최소 {RECOMMEND_MIN}명, 최대 {MAX_INTRODUCE}명. 추천된 분이 소개 화면에서 미리 체크돼요.</li>
            <li>운영진은 추천과 관계없이 다른 후보를 직접 골라 소개할 수 있어요.</li>
            <li>설정을 바꾸면 다음에 소개 후보를 열 때부터 적용돼요. 이미 한 소개는 바뀌지 않아요.</li>
          </ul>
          <div className="text-secondary small mt-2">마지막 저장: {formatDateTime(settings.updatedAt)}{settings.adminName ? ` · ${settings.adminName}` : ""}</div>
        </div>
      </div>

      <RecommendSettingsForm settings={{ sortKeys: settings.sortKeys, recentActiveDays: settings.recentActiveDays, chosenPoints: settings.chosenPoints }} canEdit={admin.isSuper} />
    </div>
  );
}
