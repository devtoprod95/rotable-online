import type { Metadata } from "next";
import Link from "next/link";
import { PasswordForm } from "@/features/auth/components/PasswordForm";

export const metadata: Metadata = { title: "비밀번호 변경" };

export default function PasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">비밀번호 변경</h1>
      <PasswordForm />
      <Link href="/me" className="text-center text-sm font-semibold text-brand-600">
        ← 내 정보로
      </Link>
    </>
  );
}
