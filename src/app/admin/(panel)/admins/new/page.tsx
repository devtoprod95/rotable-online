import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminForm } from "@/features/admin/components/AdminForm";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { listRoles } from "@/features/admin/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "관리자 추가" };

export default function AdminNewPage() {
  return (
    <AdminPage title="관리자 추가" breadcrumb={[{ label: "관리자" }, { label: "관리자 목록", href: "/admin/admins" }, { label: "관리자 추가" }]}>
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
