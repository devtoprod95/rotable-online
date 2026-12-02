import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MEMBER_STATUS } from "@/domain/member-options";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "홈" };

const STEPS = ["가입 완료", "프로필 검토", "소개 받기", "서로 OK", "만남"];

/**
 * 홈. 회원 정보가 필요한 부분(인사 카드·진행 상황)만 페이지 안의 Suspense 로 감싸고, 나머지는 바로 그린다.
 * 탭 이동은 transition 이라 이미 화면에 있던 Suspense(layout·loading.tsx)는 fallback 을 다시 보여주지 않는다.
 * 그래서 기다려야 하는 부분은 새로 그려지는 페이지 안에 Suspense 를 둔다. (없으면 Next 가 "uncached data" 경고를 띄운다)
 */
export default function HomePage() {
  return (
    <>
      <Suspense fallback={<MemberStatusSkeleton />}>
        <MemberStatus />
      </Suspense>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">오늘의 소개</h2>
        <div className="mt-3 flex flex-col items-center gap-2 rounded-2xl bg-brand-50/60 px-4 py-8 text-center">
          <span className="text-3xl" aria-hidden="true">💌</span>
          <p className="font-bold text-zinc-800">아직 도착한 소개가 없어요</p>
          <p className="text-sm text-zinc-500">소개가 도착하면 이곳과 매칭 결과에서 확인할 수 있어요.</p>
        </div>
      </section>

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
    </>
  );
}

function MemberStatusSkeleton() {
  return (
    <>
      <div className="h-36 animate-pulse rounded-3xl bg-brand-100" />
      <div className="h-32 animate-pulse rounded-3xl bg-white" />
    </>
  );
}

async function MemberStatus() {
  const member  = await getCurrentMember();
  const pending = member?.status === MEMBER_STATUS.PENDING;
  const current = pending ? 1 : 2; // STEPS 의 현재 단계 번호(0부터)

  return (
    <>
      <section className="btn-jelly rounded-3xl p-6 text-white">
        <p className="text-sm font-semibold opacity-90">{pending ? "검토 중" : "소개 준비 중"}</p>
        <h1 className="mt-1 text-2xl font-extrabold">{member?.name}님, 안녕하세요 👋</h1>
        <p className="mt-2 text-sm leading-relaxed opacity-95">
          {pending
            ? "가입 정보를 꼼꼼히 확인하고 있어요. 확인이 끝나면 어울리는 분을 소개해 드릴게요."
            : "선호 조건에 맞는 분을 찾고 있어요. 소개가 도착하면 알려 드릴게요."}
        </p>
      </section>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">진행 상황</h2>
        <ol className="mt-4 flex items-start justify-between gap-1">
          {STEPS.map((label, index) => (
            <li key={label} className="flex flex-1 flex-col items-center gap-2 text-center">
              <span
                className={
                  "flex size-8 items-center justify-center rounded-full text-sm font-bold " +
                  (index < current
                    ? "bg-brand-500 text-white"
                    : index === current
                      ? "border-2 border-brand-500 bg-white text-brand-600"
                      : "bg-zinc-100 text-zinc-400")
                }
              >
                {index < current ? "✓" : index + 1}
              </span>
              <span className={"text-[11px] font-semibold " + (index === current ? "text-brand-600" : "text-zinc-500")}>{label}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
