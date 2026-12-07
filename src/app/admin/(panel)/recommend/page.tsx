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
      {/* 한눈에: 짧은 칸 3개. 자세한 설명은 ? 에 마우스를 올리면 보인다 */}
      <div className="row g-3">
        <div className="col-12 col-md-4">
          <div className="card card-sm h-100"><div className="card-body">
            <div className="text-secondary small">후보</div>
            <div className="fw-bold">아직 서로 소개된 적 없는 이성</div>
            <div className="small text-secondary">이용권이 없는 사람도 후보예요.</div>
          </div></div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card card-sm h-100"><div className="card-body">
            <div className="text-secondary small">추천 인원</div>
            <div className="fw-bold">남은 소개 수의 절반 ({RECOMMEND_MIN}~{MAX_INTRODUCE}명)</div>
            <div className="small text-secondary">미리 체크만 돼요. 빼거나 다른 사람을 골라도 돼요.</div>
          </div></div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card card-sm h-100"><div className="card-body">
            <div className="text-secondary small">마지막 저장</div>
            <div className="fw-bold">{formatDateTime(settings.updatedAt)}{settings.adminName ? ` · ${settings.adminName}` : ""}</div>
            <div className="small text-secondary">저장하면 다음 소개부터 바로 적용돼요.</div>
          </div></div>
        </div>
      </div>

      <RecommendSettingsForm settings={{ sortKeys: settings.sortKeys, recentActiveDays: settings.recentActiveDays, chosenPoints: settings.chosenPoints }} canEdit={admin.isSuper} />
    </div>
  );
}
