import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { LegalDocument } from "@/features/site/components/LegalDocument";
import { privacySections } from "@/features/site/domain/legal";
import { LoadingMark } from "@/shared/components/NavigationLoading";

export const metadata: Metadata = { title: "개인정보처리방침", description: "로테이블 온라인 소개팅 개인정보처리방침.", alternates: { canonical: "/privacy" } };

/** 공개 개인정보처리방침. 수집 항목·목적·제3자 제공은 가입 동의 항목(CONSENT_ITEMS)이 원본이다. */
export default function PrivacyPage() {
  return (
    <AuthShell title="개인정보처리방침" subtitle="회원님의 정보를 어떻게 다루고 지키는지 안내해 드려요." width="xl">
      <Suspense fallback={<LoadingMark />}>
        <PrivacyBody />
      </Suspense>
    </AuthShell>
  );
}

async function PrivacyBody() {
  await connection(); // 사진 저장소(PHOTO_STORAGE)는 빌드가 아니라 실행 중인 서버의 설정을 읽는다

  return <LegalDocument sections={privacySections(process.env.PHOTO_STORAGE)} other={{ href: "/terms", label: "이용약관" }} />;
}
