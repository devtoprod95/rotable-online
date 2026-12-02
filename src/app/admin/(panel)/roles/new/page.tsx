import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RoleForm } from "@/components/admin/RoleForm";
import { AdminPage, TableSkeleton } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "권한 추가" };

export default function AdminRoleNewPage() {
  return (
    <AdminPage
      title="권한 추가"
      pretitle="관리자 · 권한"
      actions={
        <Link href="/admin/roles" className="btn">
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

  return <RoleForm />;
}
