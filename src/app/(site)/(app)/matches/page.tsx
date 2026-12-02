import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButtonClass } from "@/components/form-ui";
import { MEMBER_STATUS } from "@/domain/member-options";
import { getPrefPickState } from "@/server/services/member-prefs";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "매칭" };

const GROUPS = [
  { title: "새로 도착한 소개", body: "소개받은 분의 프로필을 보고 OK 여부를 알려 주세요." },
  { title: "답을 기다리는 중", body: "내가 OK 한 뒤 상대의 답을 기다리는 분들이에요." },
  { title: "서로 OK", body: "두 분 모두 마음이 맞은 분들이에요. 매칭권으로 만남을 이어 가요." },
];

/** 매칭. 소개를 받으려면 승인과 선호 선택이 끝나야 해서, 아직이면 지금 무엇을 하면 되는지 먼저 안내한다. */
export default function MatchesPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">매칭</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-white" />}>
        <MatchesBody />
      </Suspense>
    </>
  );
}

function Notice({ title, body, href, action }: { title: string; body: string; href?: string; action?: string }) {
  return (
    <section className="card-soft rounded-3xl bg-white p-5">
      <p className="text-base font-bold text-zinc-900">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-zinc-500">{body}</p>
      {href && action ? (
        <Link href={href} className={primaryButtonClass + " mt-4 block text-center"}>
          {action}
        </Link>
      ) : null}
    </section>
  );
}

async function MatchesBody() {
  const member = await getCurrentMember();

  if (member?.status === MEMBER_STATUS.REJECTED) {
    return <Notice title="승인이 거절되었어요" body="홈에서 거절 사유를 확인하고 내용을 보완해 다시 등록해 주세요." href="/home" action="홈으로" />;
  }

  if (member?.status !== MEMBER_STATUS.ACTIVE) {
    return <Notice title="가입 정보를 확인하고 있어요" body="운영진이 확인을 마치면 선호 조건을 고르고 소개를 받을 수 있어요." />;
  }

  const pick = await getPrefPickState(member.id);
  if (pick !== null && !pick.done) {
    return (
      <Notice
        title="선호 조건을 먼저 골라 주세요"
        body={`내가 정한 선호 조건 중에서 가장 중요한 ${pick.required}개를 고르면 소개가 시작돼요. 아직 선택을 마치지 않았어요.`}
        href="/picks"
        action="선호 조건 고르기"
      />
    );
  }

  return (
    <>
      {GROUPS.map((group) => (
        <section key={group.title} className="card-soft rounded-3xl bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-900">{group.title}</h2>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">0</span>
          </div>
          <p className="mt-1 text-sm text-zinc-500">{group.body}</p>
          <p className="mt-4 rounded-2xl bg-zinc-50 py-6 text-center text-sm text-zinc-400">아직 없어요</p>
        </section>
      ))}
    </>
  );
}
