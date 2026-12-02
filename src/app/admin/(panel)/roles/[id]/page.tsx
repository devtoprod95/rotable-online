import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RoleForm } from "@/components/admin/RoleForm";
import { AdminPage, TableSkeleton } from "@/components/admin/ui";
import { findRole } from "@/server/repositories/admin";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "권한 수정" };

export default function AdminRoleEditPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AdminPage
      title="권한 수정"
      pretitle="관리자 · 권한"
      actions={
        <Link href="/admin/roles" className="btn">
          <i className="ti ti-arrow-left me-1" />
          목록
        </Link>
      }
    >
      <Suspense fallback={<TableSkeleton />}>
        <EditForm params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function EditForm({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("super");

  const id   = Number((await params).id);
  const role = Number.isInteger(id) ? await findRole(id) : null;
  if (role === null) {
    notFound();
  }

  return <RoleForm role={{ id: role.id, name: role.name, displayName: role.displayName, isSystem: role.isSystem, pages: role.pages }} />;
}
