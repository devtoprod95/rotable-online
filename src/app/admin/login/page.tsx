import type { Metadata } from "next";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { AdminCenterShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = { title: "로그인" };

export default function AdminLoginPage() {
  return (
    <AdminCenterShell>
      <AdminLoginForm />
    </AdminCenterShell>
  );
}
