import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { LegalDocument } from "@/features/site/components/LegalDocument";
import { TERMS_SECTIONS } from "@/features/site/domain/legal";

export const metadata: Metadata = { title: "이용약관", description: "로테이블 온라인 소개팅 서비스 이용약관.", alternates: { canonical: "/terms" } };

/** 공개 이용약관. 내용의 원본은 가입 동의 항목(CONSENT_ITEMS)이다. */
export default function TermsPage() {
  return (
    <AuthShell title="이용약관" subtitle="로테이블 온라인을 이용하기 전에 꼭 확인해 주세요." width="xl">
      <LegalDocument sections={TERMS_SECTIONS} other={{ href: "/privacy", label: "개인정보처리방침" }} />
    </AuthShell>
  );
}
