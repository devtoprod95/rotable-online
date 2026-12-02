import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/components/admin/ui";
import { ADMIN_MENU, ADMIN_PAGE, menuLeaves, visibleMenu } from "@/domain/admin-pages";
import { MEMBER_STATUS } from "@/domain/member-options";
import { countMembersByStatus } from "@/server/repositories/member";
import { canAccess, requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "대시보드" };

export default function AdminDashboardPage() {
  return (
    <AdminPage title="대시보드" pretitle="Overview" description="회원 가입 현황과 자주 쓰는 메뉴를 한눈에 봐요.">
      <Suspense fallback={<TableSkeleton />}>
        <Dashboard />
      </Suspense>
    </AdminPage>
  );
}

async function Dashboard() {
  const admin  = await requireAdminPage(null);
  const menus  = menuLeaves(visibleMenu(ADMIN_MENU, admin));
  const counts = canAccess(admin, ADMIN_PAGE.MEMBERS) ? await countMembersByStatus() : null;

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body d-flex align-items-center gap-3">
          <span className="adm-me-avatar" style={{ width: "3rem", height: "3rem" }} aria-hidden="true">
            {admin.name.slice(0, 1)}
          </span>
          <div>
            <div className="fw-bold fs-3 text-reset">{admin.name}님, 안녕하세요</div>
            <div className="text-secondary">{admin.isSuper ? "최고관리자 권한으로 로그인했어요." : "허용된 메뉴만 보여요."}</div>
          </div>
        </div>
      </div>

      {counts !== null && (
        <div className="row row-cards">
          <Stat label="심사 대기" value={counts[MEMBER_STATUS.PENDING]} href="/admin/members?status=pending" icon="user-question" tone="yellow" />
          <Stat label="승인 완료" value={counts[MEMBER_STATUS.ACTIVE]}  href="/admin/members?status=active"  icon="user-check"    tone="green" />
          <Stat label="전체 회원" value={counts.pending + counts.active + counts.suspended} href="/admin/members?status=all" icon="users" tone="primary" />
        </div>
      )}

      {menus.length === 0 ? (
        <div className="alert alert-info mb-0">아직 허용된 메뉴가 없어요. 최고관리자에게 권한을 요청해 주세요.</div>
      ) : (
        <div className="row row-cards">
          {menus.map((m) => (
            <div key={m.href} className="col-sm-6 col-lg-4">
              <Link href={m.href ?? "/admin"} className="card card-link card-link-pop text-decoration-none">
                <div className="card-body d-flex align-items-center gap-3">
                  <span className="avatar bg-primary-lt">
                    <i className={`ti ti-${m.icon} fs-2`} />
                  </span>
                  <span className="fw-bold text-reset">{m.label}</span>
                  <i className="ti ti-chevron-right ms-auto text-secondary" />
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, href, icon, tone }: { label: string; value: number; href: string; icon: string; tone: "yellow" | "green" | "primary" }) {
  return (
    <div className="col-sm-6 col-lg-4">
      <Link href={href} className="card card-link card-link-pop text-decoration-none">
        <div className="card-body">
          <div className="d-flex align-items-center gap-3">
            <span className={`avatar avatar-md bg-${tone}-lt`}>
              <i className={`ti ti-${icon} fs-2`} />
            </span>
            <div>
              <div className="text-secondary">{label}</div>
              <div className="adm-stat">
                {value}
                <span className="fs-5 fw-normal text-secondary ms-1">명</span>
              </div>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
}
