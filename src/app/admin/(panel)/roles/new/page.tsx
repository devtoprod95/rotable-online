import type { Metadata } from "next";
import { Suspense } from "react";
import { RoleForm } from "@/features/admin/components/RoleForm";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "권한 추가" };

export default function AdminRoleNewPage() {
  return (
    <AdminPage title="권한 추가" breadcrumb={[{ label: "관리자" }, { label: "권한", href: "/admin/roles" }, { label: "권한 추가" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <NewForm />
      </Suspense>
    </AdminPage>
  );
}

async function NewForm() {
  await requireAdminPage("super");

  return <RoleForm />;
}
