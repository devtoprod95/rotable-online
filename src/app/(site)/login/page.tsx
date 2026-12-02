import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <AuthShell title="다시 만나서 반가워요" subtitle="휴대폰 번호로 로그인해요">
      <LoginForm />
    </AuthShell>
  );
}
