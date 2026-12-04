import type { Metadata } from "next";
import { AdminBrand } from "@/features/admin/components/AdminBrand";
import { AdminLoginForm } from "@/features/admin/components/AdminLoginForm";

export const metadata: Metadata = { title: "로그인" };

/** 관리자 로그인. 사이드바·헤더 없이 가운데에 로고와 로그인 카드만 둔다(docs/design/admin.md 8장). */
export default function AdminLoginPage() {
  return (
    <div className="adm-login-bg d-flex flex-column min-vh-100">
      <main className="flex-fill d-flex align-items-center justify-content-center px-3 py-5">
        <div className="adm-login-wrap">
          <div className="d-flex justify-content-center mb-4">
            <AdminBrand size={56} href={null} />
          </div>
          <AdminLoginForm />
          <p className="text-center text-secondary small mt-4 mb-0">© Rotable Online · 운영진 전용 관리자 화면이에요</p>
        </div>
      </main>
    </div>
  );
}
