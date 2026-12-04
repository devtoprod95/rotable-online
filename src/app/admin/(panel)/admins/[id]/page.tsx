import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminForm } from "@/features/admin/components/AdminForm";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { findAdmin, listRoles } from "@/features/admin/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "관리자 수정" };

export default function AdminEditPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AdminPage title="관리자 수정" breadcrumb={[{ label: "관리자" }, { label: "관리자 목록", href: "/admin/admins" }, { label: "관리자 수정" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <EditForm params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function EditForm({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("super");

  const id    = Number((await params).id);
  const admin = Number.isInteger(id) ? await findAdmin(id) : null;
  if (admin === null) {
    notFound();
  }

  const roles = (await listRoles()).map((r) => ({ id: r.id, name: r.name, displayName: r.displayName, pages: r.pages }));

  return <AdminForm roles={roles} admin={{ id: admin.id, username: admin.username, name: admin.name, isActive: admin.isActive, roleIds: admin.roleIds }} />;
}
