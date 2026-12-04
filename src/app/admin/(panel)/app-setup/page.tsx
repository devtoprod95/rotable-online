import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminInstallCard } from "@/features/pwa/components/AdminInstallCard";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_APP_NAME, ADMIN_INSTALL_GUIDES, ADMIN_PUSH_TROUBLESHOOT } from "@/features/pwa/domain/admin-app";
import { ADMIN_PUSH_MESSAGE } from "@/features/push/domain/admin-push";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "관리자 앱 설치 · 알림" };

/**
 * 관리자 앱(PWA) 설치·알림 안내(모든 관리자). 이 기기의 설치·알림 상태를 맨 위에 두고, 기기별 설치 순서를 카드로 보여 준다.
 * PC 는 두 칸, 모바일은 한 칸. 내 기기에 맞는 안내만 펼쳐 볼 수 있게 접힘 카드로 둔다.
 */
export default function AdminAppSetupPage() {
  return (
    <AdminPage title="관리자 앱 설치 · 알림" breadcrumb={[{ label: "안내" }, { label: "관리자 앱 설치 · 알림" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <Body />
      </Suspense>
    </AdminPage>
  );
}

async function Body() {
  await requireAdminPage(null);

  return (
    <div className="d-flex flex-column gap-3">
      <AdminInstallCard />

      <div className="alert alert-info mb-0">
        <i className="ti ti-info-circle me-1" aria-hidden="true" />
        {ADMIN_APP_NAME}는 회원 앱(Rotable Online)과 따로 설치돼요. 같은 휴대폰에 두 앱을 함께 둘 수 있고, 관리자 알림은 관리자 앱에서만 와요.
      </div>

      <div className="row g-3">
        {ADMIN_INSTALL_GUIDES.map((guide) => (
          <div key={guide.id} className="col-12 col-lg-6">
            <details className="card adm-guide h-100">
              <summary className="card-header">
                <span className="d-flex align-items-center gap-2">
                  <span className="avatar avatar-sm rounded-circle bg-primary-lt flex-shrink-0"><i className={`ti ti-${guide.icon}`} aria-hidden="true" /></span>
                  <span style={{ minWidth: 0 }}>
                    <span className="d-block fw-bold">{guide.device}</span>
                    <span className="d-block small">{guide.summary}</span>
                  </span>
                </span>
                <i className="ti ti-chevron-down adm-guide-chevron" aria-hidden="true" />
              </summary>
              <div className="card-body">
                <ol className="adm-guide-steps">
                  {guide.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>
              </div>
            </details>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-header"><h3 className="card-title"><i className="ti ti-bell me-2 text-primary" aria-hidden="true" />이런 때 알림이 와요</h3></div>
            <div className="list-group list-group-flush">
              {Object.entries(ADMIN_PUSH_MESSAGE).map(([kind, message]) => (
                <div key={kind} className="list-group-item">
                  <div className="fw-bold">{message.title}</div>
                  <div className="small">{message.body}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-header"><h3 className="card-title"><i className="ti ti-tool me-2 text-primary" aria-hidden="true" />알림이 오지 않으면</h3></div>
            <div className="card-body">
              <ol className="adm-guide-steps mb-0">
                {ADMIN_PUSH_TROUBLESHOOT.map((text) => <li key={text}>{text}</li>)}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
