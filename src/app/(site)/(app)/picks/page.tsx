import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { BackLink } from "@/shared/components/BackLink";
import { PrefPickForm } from "@/features/member/components/PrefPickForm";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "선호 조건 고르기" };

/** 이용권 결제가 확인된 회원이 자신의 선호 조건 중 중요한 조건을 고르는 화면. 승인 전이면 홈으로, 결제 전이면 이용권 결제를 안내한다. */
export default function PicksPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">선호 조건 고르기</h1>
      <Suspense fallback={<LoadingMark />}>
        <PicksBody />
      </Suspense>
      <BackLink fallbackHref="/home" />
    </>
  );
}

async function PicksBody() {
  const member = await getCurrentMember();
  if (member === null || member.status !== MEMBER_STATUS.ACTIVE) {
    redirect("/home");
  }

  const state = await getPrefPickState(member.id);
  if (state === null || state.base === 0) {
    redirect("/home");
  }

  if (!state.paid) {
    return (
      <section className="card-soft rounded-3xl bg-white p-5 text-sm leading-relaxed text-zinc-600">
        <p className="font-bold text-zinc-900">이용권 결제가 먼저 필요해요</p>
        <p className="mt-1">이용권을 결제하고 운영진이 결제를 확인하면 선호 조건을 고를 수 있어요. 고를 수 있는 개수는 이용권을 살 때 함께 정해요.</p>
        <Link href="/tickets" className={primaryButtonClass + " mt-4 block text-center"}>
          이용권 보러 가기
        </Link>
      </section>
    );
  }

  if (state.required === 0) {
    return (
      <section className="card-soft rounded-3xl bg-white p-5 text-sm leading-relaxed text-zinc-600">
        <p className="font-bold text-zinc-900">고를 선호 조건이 없어요</p>
        <p className="mt-1">정해 둔 선호 조건이 모두 &lsquo;상관없음&rsquo;이에요. 내 정보에서 선호 조건을 정하면 여기서 중요한 조건을 고를 수 있어요.</p>
        <Link href="/me/preferences" className="mt-3 inline-block font-semibold text-brand-600">
          선호 조건 정하러 가기 →
        </Link>
      </section>
    );
  }

  return (
    <>
      <section className="card-soft rounded-3xl bg-white p-5">
        <p className="text-sm leading-relaxed text-zinc-600">
          내가 정한 선호 조건 중에서 가장 중요하게 보는 조건을 <b className="text-brand-600">{state.required}개</b> 골라 주세요.
          {state.items.length < state.limit ? ` 정해 둔 조건이 ${state.items.length}개라서 모두 고르면 돼요.` : ""}
        </p>
      </section>
      <PrefPickForm items={state.items} picks={state.picks} required={state.required} max={state.max} />
    </>
  );
}
