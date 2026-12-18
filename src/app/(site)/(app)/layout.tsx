import { SessionRenewal } from "@/features/auth/components/SessionRenewal";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { PushToast } from "@/features/push/components/PushToast";
import { AppBadgeSync } from "@/features/push/components/AppBadgeSync";
import { AppNav } from "@/features/site/components/AppNav";
import { NavigationLoading } from "@/shared/components/NavigationLoading";
import { ScrollToTop } from "@/shared/components/ScrollToTop";
import { LiveRefresh } from "@/features/system/components/LiveRefresh";
import { HeaderActions } from "@/features/site/components/HeaderActions";
import { Brand } from "@/shared/components/Brand";
import { ImpersonationBanner } from "@/features/auth/components/ImpersonationBanner";
import { getCurrentMember, isImpersonating } from "@/features/auth/server/session";
import { countUnreadMemberPush } from "@/features/push/server/push-repository";
import { countNewMatches, getSuspensionDeadline } from "@/features/introduction/server/repository";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";

/**
 * 로그인 후 앱 화면의 공통 틀. rotable 앱(AppLayout)과 같은 구조다.
 * 가운데 480px 모바일 프레임, 위쪽 헤더(아래 모서리 둥글게), 아래쪽 탭(위 모서리 둥글게). 둘 다 sticky 로 화면에 붙어 다닌다.
 *
 * 틀(헤더·탭·본문 자리)은 회원 정보 없이 바로 그린다. 회원 정보(쿠키·DB)가 필요한 부분만 각자 Suspense 로 감싼다.
 * 이렇게 해야 페이지를 옮길 때 DB 조회를 기다리지 않고 화면이 바로 바뀐다(Next instant navigation).
 * - 쿠키가 없으면 proxy.ts 가 화면을 그리기 전에 /login 으로 보낸다.
 * - 쿠키가 있지만 세션이 만료·정지면 AuthGuard 가 /login 으로 보낸다.
 * - 페이지 본문에서 회원 정보가 필요한 부분은 각 페이지 안에서 Suspense 로 감싼다(home, me).
 */
/** 로그인한 회원 화면은 검색 결과에 나오지 않게 한다(robots.ts 의 Disallow 는 수집만 막고, 링크로 알려진 주소의 색인은 이 표시가 막는다). */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex-1 bg-zinc-200">
      <SessionRenewal scope="member" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-[480px] flex-col bg-gray-50 shadow-xl">
        <div className="sticky top-0 z-30">
          <Suspense fallback={null}>
            <ImpersonationBanner />
          </Suspense>
          <header className="app-header-bar flex items-center justify-between rounded-b-3xl border-b-2 border-brand-200 bg-white/95 px-4 shadow-[0_4px_16px_-6px_rgba(255,45,138,0.25)] backdrop-blur">
            <Brand size={36} compact href="/home" />
            <Suspense fallback={<div className="h-9 w-32 animate-pulse rounded-full bg-zinc-100" />}>
              <HeaderMember />
            </Suspense>
          </header>
        </div>
        <main className="flex flex-1 flex-col gap-5 px-4 pt-5 pb-8">
          {children}
        </main>
        {/* usePathname() 은 동적 경로(/tickets/[orderId])에서 요청 시점에만 정해지므로 Suspense 로 감싼다. */}
        <Suspense fallback={<Suspense fallback={null}><AppNav /></Suspense>}>
          <AppNavWithBadge />
        </Suspense>
        <LiveRefresh />
        <PushToast />
        {/* usePathname() 은 동적 경로에서 요청 시점에만 정해지므로 Suspense 로 감싼다. */}
        <Suspense fallback={null}>
          <NavigationLoading variant="member" />
        </Suspense>
        <Suspense fallback={null}>
          <ScrollToTop />
        </Suspense>
        <Suspense fallback={null}>
          <AuthGuard />
        </Suspense>
      </div>
    </div>
  );
}

/** 하단 탭. 매칭 탭의 새 알림 표시는 확인하지 않은 새 소개·나를 선택한 분이 있을 때 켜진다. 실시간 알림으로 화면이 다시 읽히면 같이 바뀐다. 설치한 앱 아이콘의 숫자 배지는 이와 따로 안 읽은 푸시 알림 수(받은 알림 목록)로 맞춘다. */
async function AppNavWithBadge() {
  const member = await getCurrentMember();
  const count  = member === null ? 0 : await countNewMatches(member.id);
  const unread = member === null ? 0 : await countUnreadMemberPush(member.id);
  const urgent = member?.status === MEMBER_STATUS.ACTIVE && (await getSuspensionDeadline(member.id)) !== null; // 정지 예정이라 답해야 할 일이 있음(매칭 탭에 알림 표시)
  const proxy  = await isImpersonating(); // 대행 로그인 중에는 운영진 기기의 앱 아이콘 뱃지를 회원 숫자로 바꾸지 않는다

  return (
    <>
      <AppNav matchesNew={count} matchesUrgent={urgent} />
      {proxy ? null : <AppBadgeSync count={unread} />}
    </>
  );
}

async function HeaderMember() {
  const member = await getCurrentMember();
  const unread = member === null ? 0 : await countUnreadMemberPush(member.id);

  return member === null ? null : (
    <HeaderActions name={member.name} gender={member.gender} facePhotoId={member.facePhotoId} unread={unread} />
  );
}

/** 세션이 만료됐거나 정지된 회원을 로그인 화면으로 보낸다. 화면에는 아무것도 그리지 않는다. */
async function AuthGuard() {
  if ((await getCurrentMember()) === null) {
    redirect("/login");
  }

  return null;
}
