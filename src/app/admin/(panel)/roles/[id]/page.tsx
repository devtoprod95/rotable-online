import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RoleForm } from "@/features/admin/components/RoleForm";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { findRole } from "@/features/admin/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "권한 수정" };

export default function AdminRoleEditPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AdminPage title="권한 수정" breadcrumb={[{ label: "관리자" }, { label: "권한", href: "/admin/roles" }, { label: "권한 수정" }]}>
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
