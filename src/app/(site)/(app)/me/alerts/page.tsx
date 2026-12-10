import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MemberPushList } from "@/features/push/components/MemberPushList";
import { MEMBER_PUSH_LIST_LIMIT } from "@/features/push/domain/push-inbox";
import { listMemberPush } from "@/features/push/server/push-repository";
import { getCurrentMember } from "@/features/auth/server/session";
import { LoadingMark } from "@/shared/components/NavigationLoading";

export const metadata: Metadata = { title: "받은 알림" };

/** 받은 푸시 알림 목록(최신순). 앱 아이콘 숫자 뱃지는 여기서 읽지 않은 알림 수다. */
export default function MemberAlertsPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">받은 알림</h1>

      <Suspense fallback={<LoadingMark minHeight="10rem" />}>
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
  const items  = member === null ? [] : await listMemberPush(member.id, MEMBER_PUSH_LIST_LIMIT);

  return <MemberPushList items={items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))} />;
}
