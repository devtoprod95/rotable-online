import type { ReactNode } from "react";
import { AdminBrand } from "@/features/admin/components/AdminBrand";

/** 관리자 공용 푸터. 사이드바 화면(panel layout)과 가운데 정렬 화면(AdminCenterShell)이 같은 것을 쓴다. */
export function AdminFooter() {
  return (
    <footer className="footer footer-transparent d-print-none mt-auto py-3">
      <div className="container-xl">
        <div className="row text-center align-items-center">
          <div className="col-12 text-secondary small">© Rotable Online · 운영진 전용 관리자 화면이에요</div>
        </div>
      </div>
    </footer>
  );
}

/**
 * 사이드바가 없는 관리자 화면(로그인·404·오류)의 틀: 위 헤더에 로고, 가운데에 내용, 아래에 공용 푸터.
 * 내용은 화면 한가운데에 놓인다.
 */
export function AdminCenterShell({ children }: { children: ReactNode }) {
  return (
    <div className="d-flex flex-column min-vh-100">
      <header className="navbar navbar-expand-md d-print-none border-bottom bg-white">
        <div className="container-xl">
          <AdminBrand />
        </div>
      </header>
      <main className="flex-fill d-flex align-items-center justify-content-center py-5">
        <div className="container-tight text-center">{children}</div>
      </main>
      <AdminFooter />
    </div>
  );
}
