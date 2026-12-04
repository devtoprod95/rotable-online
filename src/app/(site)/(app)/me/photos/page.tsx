import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { PhotosForm } from "@/features/member/components/PhotosForm";
import { MEMBER_STATUS, PHOTO_KIND } from "@/features/member/domain/member-options";
import { listPhotoIds } from "@/features/member/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "프로필 사진 수정" };

/** 내 정보의 프로필 사진 수정. 심사 대기·승인된 회원만 쓴다(승인 거절된 회원은 홈에서 다시 등록한다). */
export default function MyPhotosPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">프로필 사진 수정</h1>
      <Suspense fallback={<LoadingMark />}>
        <Body />
      </Suspense>
      <Link href="/me" className="text-center text-sm font-semibold text-brand-600">
        ← 내 정보로
      </Link>
    </>
  );
}

async function Body() {
  const member = await getCurrentMember();
  if (member === null || (member.status !== MEMBER_STATUS.PENDING && member.status !== MEMBER_STATUS.ACTIVE)) {
    redirect("/me");
  }

  const photos = await listPhotoIds(member.id);

  return (
    <PhotosForm
      initialIds={{
        face:  photos.filter((p) => p.kind === PHOTO_KIND.FACE).map((p) => p.id),
        style: photos.filter((p) => p.kind === PHOTO_KIND.STYLE).map((p) => p.id),
      }}
    />
  );
}
