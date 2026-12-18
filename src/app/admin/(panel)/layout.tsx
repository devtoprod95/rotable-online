import { SessionRenewal } from "@/features/auth/components/SessionRenewal";
import { Suspense, type ReactNode } from "react";
import { NavigationLoading } from "@/shared/components/NavigationLoading";
import { AdminBrand } from "@/features/admin/components/AdminBrand";
import { AdminPresence } from "@/features/admin/components/AdminPresence";
import { AdminFooter } from "@/features/admin/components/AdminShell";
import { AdminSidebar } from "@/features/admin/components/AdminSidebar";
import { ScrollFab } from "@/shared/components/admin/ScrollFab";
import { ADMIN_MENU, visibleMenu } from "@/features/admin/domain/admin-pages";
import { getCurrentAdmin } from "@/features/admin/server/admin-session";
import { AppBadgeSync } from "@/features/push/components/AppBadgeSync";
import { countUnreadAdminPush } from "@/features/push/server/admin-push-repository";

/**
 * 관리자 화면의 공통 틀: 왼쪽 세로 메뉴 + 오른쪽 본문(Tabler).
 * 틀은 바로 그리고, 로그인한 관리자가 필요한 메뉴·이름만 Suspense 로 기다린다.
 * 접근 확인은 각 페이지가 데이터를 읽기 전에 requireAdminPage() 로 한다.
 */
export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <SessionRenewal scope="admin" />
      <Suspense fallback={<SidebarSkeleton />}>
        <Sidebar />
      </Suspense>
      <div className="page-wrapper">
        {children}
        {/* usePathname() 은 동적 경로에서 요청 시점에만 정해지므로 Suspense 로 감싼다. */}
        <Suspense fallback={null}>
          <NavigationLoading variant="admin" />
        </Suspense>
        <AdminFooter />
        <ScrollFab />
        <Suspense fallback={null}>
          <AdminPresence />
        </Suspense>
      </div>
    </div>
  );
}

async function Sidebar() {
  const admin = await getCurrentAdmin();
  if (admin === null) {
    return <SidebarSkeleton />;
  }

  const menus  = visibleMenu(ADMIN_MENU, admin);
  const unread = await countUnreadAdminPush(admin.adminId); // 설치한 관리자 앱 아이콘 숫자 배지 = 안 읽은 푸시 알림 수

  return (
    <>
      <AdminSidebar menus={menus} name={admin.name} username={admin.username} unread={unread} />
      <AppBadgeSync count={unread} />
    </>
  );
}

function SidebarSkeleton() {
  return (
    <aside className="navbar navbar-vertical navbar-expand-lg">
      <div className="container-fluid">
        <div className="navbar-brand navbar-brand-autodark">
          <AdminBrand />
        </div>
      </div>
    </aside>
  );
}
