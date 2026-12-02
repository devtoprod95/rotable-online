import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminForm } from "@/components/admin/AdminForm";
import { AdminPage, TableSkeleton } from "@/components/admin/ui";
import { listRoles } from "@/server/repositories/admin";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "관리자 추가" };

export default function AdminNewPage() {
  return (
    <AdminPage
      title="관리자 추가"
      pretitle="관리자 · 권한"
      actions={
        <Link href="/admin/admins" className="btn">
          <i className="ti ti-arrow-left me-1" />
          목록
        </Link>
      }
    >
      <Suspense fallback={<TableSkeleton />}>
        <NewForm />
      </Suspense>
    </AdminPage>
  );
}

async function NewForm() {
  await requireAdminPage("super");

  return <AdminForm roles={(await listRoles()).map((r) => ({ id: r.id, name: r.name, displayName: r.displayName, pages: r.pages }))} />;
}
