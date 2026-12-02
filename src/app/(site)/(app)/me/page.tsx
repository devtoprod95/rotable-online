import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { MEMBER_STATUS } from "@/domain/member-options";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "내 정보" };

const MENUS = ["프로필 수정", "선호 조건 수정", "사진 관리", "비밀번호 변경"];

export default function MePage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">내 정보</h1>

      {/* 회원 정보가 필요한 카드만 기다린다. 나머지 화면은 바로 보인다. */}
      <Suspense fallback={<div className="h-24 animate-pulse rounded-3xl bg-white" />}>
        <MemberCard />
      </Suspense>

      <section className="card-soft rounded-3xl bg-white p-2">
        <ul className="divide-y divide-zinc-100">
          {MENUS.map((menu) => (
            <li key={menu} className="flex items-center justify-between px-3 py-3.5 text-sm font-semibold text-zinc-400">
              {menu}
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-bold text-zinc-400">준비 중</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex justify-center py-2">
        <LogoutButton />
      </div>
    </>
  );
}

async function MemberCard() {
  const member = await getCurrentMember();

  return (
    <section className="card-soft flex items-center gap-4 rounded-3xl bg-white p-5">
      <span className="btn-jelly flex size-14 items-center justify-center overflow-hidden rounded-full text-xl font-extrabold text-white">
        {member?.facePhotoId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/photos/${member.facePhotoId}`} alt="" className="size-full object-cover" />
        ) : (
          member?.name.slice(0, 1)
        )}
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-lg font-extrabold text-zinc-900">{member?.name}</p>
        <span className="w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">
          {member?.status === MEMBER_STATUS.PENDING ? "검토 중" : member?.status === MEMBER_STATUS.REJECTED ? "가입 거절" : "소개 준비 중"}
        </span>
      </div>
    </section>
  );
}
