import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_MENU, ADMIN_PAGE, menuLeaves, visibleMenu } from "@/features/admin/domain/admin-pages";
import { MEMBER_STATUS, MEMBER_STATUS_LABEL } from "@/features/member/domain/member-options";
import { countMemberTodos, countMembersByStatus } from "@/features/member/server/repository";
import { canAccess, requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "대시보드" };

export default function AdminDashboardPage() {
  return (
    <AdminPage title="대시보드" breadcrumb={[{ label: "대시보드" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <Dashboard />
      </Suspense>
    </AdminPage>
  );
}

async function Dashboard() {
  const admin           = await requireAdminPage(null);
  const menus           = menuLeaves(visibleMenu(ADMIN_MENU, admin));
  const canMembers      = canAccess(admin, ADMIN_PAGE.MEMBERS);
  const [counts, todos] = canMembers ? await Promise.all([countMembersByStatus(), countMemberTodos()]) : [null, null];

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body d-flex align-items-center gap-3 p-3 p-md-4">
          <span className="adm-me-avatar" style={{ width: "3rem", height: "3rem" }} aria-hidden="true">
            {admin.name.slice(0, 1)}
          </span>
          <div>
            <div className="fw-bold fs-3 text-reset text-break">{admin.name}님, 안녕하세요</div>
            <div className="text-secondary">{admin.isSuper ? "최고관리자 권한으로 로그인했어요." : "허용된 메뉴만 보여요."}</div>
          </div>
        </div>
      </div>

      {counts !== null && (
        <div className="row row-cards g-2 g-md-3">
          <Stat label={MEMBER_STATUS_LABEL[MEMBER_STATUS.PENDING]} value={counts[MEMBER_STATUS.PENDING]} href="/admin/members?status=pending" icon="user-question" tone="yellow" />
          <Stat label={MEMBER_STATUS_LABEL[MEMBER_STATUS.ACTIVE]}  value={counts[MEMBER_STATUS.ACTIVE]}  href="/admin/members?status=active"  icon="user-check"    tone="green" />
          <Stat label="전체 회원" value={counts.pending + counts.active + counts.rejected + counts.suspended} href="/admin/members?status=all" icon="users" tone="primary" />
        </div>
      )}

      {todos !== null && (
        <div>
          <div className="fw-bold mb-2">처리할 일</div>
          <div className="row row-cards g-2 g-md-3">
            <Stat label="소개 필요"     value={todos.introNeeded} href="/admin/members?intro=needed"    icon="heart-handshake" tone="blue" />
            <Stat label="매칭권 미구매" value={todos.ticketHold}  href="/admin/members?hold=held"      icon="ticket"          tone="orange" />
            <Stat label="재승인 요청"   value={todos.reapplied}   href="/admin/members?reapply=yes"    icon="user-exclamation" tone="red" />
          </div>
        </div>
      )}

      {menus.length === 0 ? (
        <div className="alert alert-info mb-0">아직 허용된 메뉴가 없어요. 최고관리자에게 권한을 요청해 주세요.</div>
      ) : (
        <nav className="row row-cards g-2 g-md-3" aria-label="빠른 메뉴">
          {menus.map((m) => (
            <div key={m.href} className="col-sm-6 col-lg-4">
              <Link href={m.href ?? "/admin"} className="card card-link card-link-pop h-100 text-decoration-none">
                <div className="card-body d-flex align-items-center gap-3 p-2 p-md-3">
                  <span className="avatar bg-primary-lt flex-shrink-0">
                    <i className={`ti ti-${m.icon} fs-2`} aria-hidden="true" />
                  </span>
                  <span className="fw-bold text-reset">{m.label}</span>
                  <i className="ti ti-chevron-right ms-auto text-secondary" aria-hidden="true" />
                </div>
              </Link>
            </div>
          ))}
        </nav>
      )}
    </div>
  );
}

function Stat({ label, value, href, icon, tone }: { label: string; value: number; href: string; icon: string; tone: "yellow" | "green" | "primary" | "blue" | "orange" | "red" }) {
  return (
    <div className="col-4">
      <Link href={href} className="card card-link card-link-pop h-100 text-decoration-none">
        <div className="card-body p-2 p-md-3">
          <div className="d-flex align-items-center gap-3">
            <span className={`avatar avatar-md bg-${tone}-lt d-none d-md-inline-flex flex-shrink-0`}>
              <i className={`ti ti-${icon} fs-2`} aria-hidden="true" />
            </span>
            <div className="w-100 text-center text-md-start">
              <div className="text-secondary">{label}</div>
              <div className="adm-stat text-break">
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
