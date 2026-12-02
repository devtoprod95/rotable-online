import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppNav } from "@/components/app/AppNav";
import { HeaderActions } from "@/components/app/HeaderActions";
import { Brand } from "@/components/Brand";
import { getCurrentMember } from "@/server/services/session";

/**
 * 로그인 후 앱 화면의 공통 틀. rotable 앱(AppLayout)과 같은 구조다.
 * 가운데 480px 모바일 프레임, 위쪽 헤더(아래 모서리 둥글게), 아래쪽 탭(위 모서리 둥글게). 둘 다 sticky 로 화면에 붙어 다닌다.
 * 로그인하지 않았으면 로그인 화면으로 보낸다.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen flex-1 bg-zinc-200" />}>
      <AppFrame>{children}</AppFrame>
    </Suspense>
  );
}

async function AppFrame({ children }: { children: ReactNode }) {
  const member = await getCurrentMember();
  if (member === null) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex-1 bg-zinc-200">
      <div className="relative mx-auto flex min-h-screen w-full max-w-[480px] flex-col bg-gray-50 shadow-xl">
        {/* 헤더·하단 탭은 sticky 다. 화면 흐름 안에서 자기 높이만큼 자리를 차지하므로 본문과 겹치지 않는다. */}
        <header className="app-header-bar sticky top-0 z-30 flex items-center justify-between rounded-b-3xl border-b-2 border-brand-200 bg-white/95 px-4 shadow-[0_4px_16px_-6px_rgba(255,45,138,0.25)] backdrop-blur">
          <Brand size={36} compact href="/home" />
          <HeaderActions name={member.name} gender={member.gender} facePhotoId={member.facePhotoId} />
        </header>
        <main className="flex flex-1 flex-col gap-5 px-4 pt-5 pb-8">
          {children}
        </main>
        <AppNav />
      </div>
    </div>
  );
}
