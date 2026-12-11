import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { OfflinePromoCard } from "@/features/site/components/OfflinePromoCard";

export const metadata: Metadata = {
  title:       "로그인",
  description: "로테이블 온라인 소개팅 로그인. 받은 소개와 매칭 상태를 확인하세요.",
  alternates:  { canonical: "/login" },
};

export default function LoginPage() {
  return (
    <AuthShell title="로테이블 로그인" subtitle="가입할 때 등록한 휴대폰 번호와 비밀번호를 입력해 주세요." showSignup centered>
      <LoginForm />
      {/* 로그인 아래: 오프라인 만남 안내(작은 카드). 모바일은 버튼이 전체 폭으로 아래에 */}
      <OfflinePromoCard compact />
    </AuthShell>
  );
}
