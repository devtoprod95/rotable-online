import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { SignupForm } from "@/features/auth/components/SignupForm";

export const metadata: Metadata = {
  title:       "회원가입",
  description: "로테이블 온라인 소개팅 회원가입. 사진과 프로필을 등록하면 운영진이 직접 심사하고, 선호 조건에 맞는 분을 소개해 드려요. 서울·경기·인천 미혼 남녀 대상.",
  alternates:  { canonical: "/signup" },
};

export default function SignupPage() {
  return (
    <AuthShell title="설레는 만남, 시작해 볼까요?" subtitle="프로필을 만들면 마음에 맞는 분을 소개해 드려요" width="xl">
      <SignupForm />
    </AuthShell>
  );
}
