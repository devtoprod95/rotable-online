import { ImpersonationTabGuard } from "@/features/auth/components/ImpersonationTabGuard";
import { ImpersonationLeaveButton } from "@/features/auth/components/ImpersonationLeaveButton";
import { getCurrentMember, isImpersonating } from "@/features/auth/server/session";

/** 관리자 대행 로그인 중일 때 화면 맨 위에 보이는 안내. 회원이 직접 로그인한 세션에는 보이지 않는다. */
export async function ImpersonationBanner() {
  if (!(await isImpersonating())) {
    return null;
  }

  const member = await getCurrentMember();

  return (
    <div className="flex items-center justify-between gap-3 bg-zinc-800 px-4 py-2 text-xs font-bold text-white">
      <span className="min-w-0 truncate">관리자 대행 로그인 중{member ? ` · ${member.name}님` : ""}</span>
      {member ? <ImpersonationLeaveButton memberId={member.id} /> : null}
      {member ? <ImpersonationTabGuard memberId={member.id} /> : null}
    </div>
  );
}
