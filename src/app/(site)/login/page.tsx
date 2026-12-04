import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <AuthShell title="로테이블 로그인" subtitle="가입할 때 등록한 휴대폰 번호와 비밀번호를 입력해 주세요." showSignup centered>
      <LoginForm />
    </AuthShell>
  );
}
