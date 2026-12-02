import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { MEMBER_STATUS } from "@/domain/member-options";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "내 정보" };

/** 내 정보에서 고칠 수 있는 것은 선호 조건, 프로필 사진, 비밀번호까지다(프로필 본문은 고치지 않는다). onlyOpen: 승인 거절된 회원은 홈에서 다시 등록하므로 숨긴다. */
const MENUS = [
  { href: "/me/preferences", label: "선호 조건 수정",   onlyOpen: true },
  { href: "/me/photos",      label: "프로필 사진 수정", onlyOpen: true },
  { href: "/me/password",    label: "비밀번호 변경",    onlyOpen: false },
];

export default function MePage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">내 정보</h1>

      {/* 회원 정보가 필요한 카드만 기다린다. 나머지 화면은 바로 보인다. */}
      <Suspense fallback={<div className="h-24 animate-pulse rounded-3xl bg-white" />}>
        <MemberCard />
      </Suspense>

      <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-white" />}>
        <Menus />
      </Suspense>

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
          {member?.status === MEMBER_STATUS.PENDING ? "검토 중" : member?.status === MEMBER_STATUS.REJECTED ? "승인 거절" : "소개 준비 중"}
        </span>
      </div>
    </section>
  );
}

async function Menus() {
  const member = await getCurrentMember();
  const open   = member?.status === MEMBER_STATUS.PENDING || member?.status === MEMBER_STATUS.ACTIVE;

  return (
    <section className="card-soft rounded-3xl bg-white p-2">
      <ul className="divide-y divide-zinc-100">
        {MENUS.filter((m) => open || !m.onlyOpen).map((menu) => (
          <li key={menu.href}>
            <Link href={menu.href} className="flex items-center justify-between px-3 py-3.5 text-sm font-semibold text-zinc-800">
              {menu.label}
              <span aria-hidden="true" className="text-zinc-400">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
