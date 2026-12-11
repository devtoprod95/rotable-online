import type { ReactNode } from "react";
import { Suspense } from "react";
import { getCurrentMember } from "@/features/auth/server/session";

/** 로그인한 회원이면 member, 아니면 guest 를 보여 준다. 소개 페이지(/)는 로그인해도 볼 수 있어, 버튼만 로그인 상태에 맞춰 바꾼다. 확인 전에는 guest 를 보여 준다. */
export function MemberAware({ member, guest }: { member: ReactNode; guest: ReactNode }) {
  return (
    <Suspense fallback={guest}>
      <Resolved member={member} guest={guest} />
    </Suspense>
  );
}

async function Resolved({ member, guest }: { member: ReactNode; guest: ReactNode }) {
  return (await getCurrentMember()) !== null ? member : guest;
}
