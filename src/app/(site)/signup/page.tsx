import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { SignupForm } from "@/features/auth/components/SignupForm";

export const metadata: Metadata = { title: "회원가입" };

export default function SignupPage() {
  return (
    <AuthShell title="설레는 만남, 시작해 볼까요?" subtitle="프로필을 만들면 마음에 맞는 분을 소개해 드려요" width="xl">
      <SignupForm />
    </AuthShell>
  );
}
