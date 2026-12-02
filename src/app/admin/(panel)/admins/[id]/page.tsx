import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminForm } from "@/components/admin/AdminForm";
import { AdminPage, TableSkeleton } from "@/components/admin/ui";
import { findAdmin, listRoles } from "@/server/repositories/admin";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "관리자 수정" };

export default function AdminEditPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AdminPage
      title="관리자 수정"
      pretitle="관리자 · 권한"
      actions={
        <Link href="/admin/admins" className="btn">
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

  const id    = Number((await params).id);
  const admin = Number.isInteger(id) ? await findAdmin(id) : null;
  if (admin === null) {
    notFound();
  }

  const roles = (await listRoles()).map((r) => ({ id: r.id, name: r.name, displayName: r.displayName, pages: r.pages }));

  return <AdminForm roles={roles} admin={{ id: admin.id, username: admin.username, name: admin.name, isActive: admin.isActive, roleIds: admin.roleIds }} />;
}
