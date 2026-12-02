import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HOME_PROGRESS_STEP_COUNT, HOME_SHORTCUT_FROM_STEP, JOURNEY_STEPS, resolveJourneyStep } from "@/domain/member-journey";
import { MEMBER_STATUS } from "@/domain/member-options";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "홈" };

/**
 * 홈. 가입 → 운영진 확인 → 선호 선택 → 소개 → 서로 OK → 결제 → 만남 순서(`src/domain/member-journey.ts`)에서
 * 회원이 지금 어디에 있는지 보여 준다.
 *
 * 회원 정보가 필요한 부분(인사 카드·진행 상황)만 페이지 안의 Suspense 로 감싸고, 나머지는 바로 그린다.
 * 탭 이동은 transition 이라 이미 화면에 있던 Suspense(layout·loading.tsx)는 fallback 을 다시 보여주지 않는다.
 * 그래서 기다려야 하는 부분은 새로 그려지는 페이지 안에 Suspense 를 둔다. (없으면 Next 가 "uncached data" 경고를 띄운다)
 */
export default function HomePage() {
  return (
    <>
      <Suspense fallback={<MemberStatusSkeleton />}>
        <MemberStatus />
      </Suspense>

      <Suspense fallback={null}>
        <Shortcuts />
      </Suspense>
    </>
  );
}

/** 소개가 시작된 뒤에만 보인다. 그 전에는 매칭 결과도 문의할 일도 없으므로 홈을 비운다. */
async function Shortcuts() {
  const member = await getCurrentMember();

  if (member === null || resolveJourneyStep(member.status) < HOME_SHORTCUT_FROM_STEP) {
    return null;
  }

  return (
    <section className="grid grid-cols-2 gap-3">
      <Link href="/matches" className="card-soft rounded-3xl bg-white p-4 text-sm font-bold text-zinc-800">
        💗 매칭 결과 보기
        <span className="mt-1 block text-xs font-normal text-zinc-500">소개받은 분들과 진행 상황</span>
      </Link>
      <Link href="/inquiry" className="card-soft rounded-3xl bg-white p-4 text-sm font-bold text-zinc-800">
        💬 문의하기
        <span className="mt-1 block text-xs font-normal text-zinc-500">궁금한 점을 알려 주세요</span>
      </Link>
    </section>
  );
}

function MemberStatusSkeleton() {
  return (
    <>
      <div className="h-40 animate-pulse rounded-3xl bg-brand-100" />
      <div className="h-32 animate-pulse rounded-3xl bg-white" />
    </>
  );
}

async function MemberStatus() {
  const member  = await getCurrentMember();

  // 가입이 거절된 회원: 진행 상황 대신 운영진이 남긴 사유를 보여 준다.
  if (member?.status === MEMBER_STATUS.REJECTED) {
    return (
      <>
        <section className="btn-jelly rounded-3xl p-6 text-white">
          <p className="text-sm font-semibold opacity-90">보완이 필요해요</p>
          <h1 className="mt-1 text-2xl font-extrabold">{member.name}님, 안녕하세요 👋</h1>
          <p className="mt-3 text-sm leading-relaxed opacity-95">운영진이 가입 정보를 꼼꼼히 살펴봤어요. 아래 내용을 확인해 주세요.</p>
        </section>

        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">운영진이 남긴 말</h2>
          <p className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-brand-50/60 p-4 text-sm leading-relaxed text-zinc-800">{member.rejectReason}</p>
          <p className="mt-3 text-sm text-zinc-500">궁금한 점은 아래 문의하기로 알려 주세요.</p>
        </section>
      </>
    );
  }

  const current = member === null ? 0 : resolveJourneyStep(member.status);
  const step    = JOURNEY_STEPS[current];

  return (
    <>
      <section className="btn-jelly rounded-3xl p-6 text-white">
        <p className="text-sm font-semibold opacity-90">{step.badge}</p>
        <h1 className="mt-1 text-2xl font-extrabold">{member?.name}님, 안녕하세요 👋</h1>
        <p className="mt-3 text-base font-bold">{step.title}</p>
        <p className="mt-1 text-sm leading-relaxed opacity-95">{step.description}</p>
      </section>

      {current < HOME_PROGRESS_STEP_COUNT && (
        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">진행 상황</h2>
          <ol className="mt-4 flex items-start justify-between gap-0.5">
            {JOURNEY_STEPS.slice(0, HOME_PROGRESS_STEP_COUNT).map((item, index) => (
              <li key={item.label} className="flex flex-1 flex-col items-center gap-2 text-center">
                <span
                  className={
                    "flex size-7 items-center justify-center rounded-full text-xs font-bold " +
                    (index < current
                      ? "bg-brand-500 text-white"
                      : index === current
                        ? "border-2 border-brand-500 bg-white text-brand-600"
                        : "bg-zinc-100 text-zinc-400")
                  }
                >
                  {index < current ? "✓" : index + 1}
                </span>
                <span className={"text-[10px] leading-tight font-semibold " + (index === current ? "text-brand-600" : "text-zinc-500")}>
                  {item.label}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
