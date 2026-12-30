import type { Metadata } from "next";
import { PREFERENCES_PATH } from "@/features/member/domain/pref-items";
import { ZoomablePhoto } from "@/features/member/components/PhotoLightbox";
import { PROFILE_TEXTS_PATH } from "@/features/member/domain/profile-text-form";
import Link from "next/link";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { OfflinePromoCard } from "@/features/site/components/OfflinePromoCard";
import { WithdrawButton } from "@/features/auth/components/WithdrawButton";
import { MEMBER_STATUS, MEMBER_STATUS_LABEL } from "@/features/member/domain/member-options";
import { VISIBILITY_PATH } from "@/features/member/domain/profile-visibility";
import { APP_SETUP_PATH } from "@/features/push/domain/push";
import { Countdown } from "@/shared/components/Countdown";
import { getMemberDeadline, getMemberSuspensionPolicy } from "@/features/introduction/server/repository";
import { getRecommendSettings } from "@/features/introduction/server/recommend-settings";
import { MyScore } from "@/features/introduction/components/MyScore";
import { SUSPENSION_INFO, memberDeadlineText } from "@/features/introduction/domain/introduction-rules";
import { formatRemaining } from "@/features/payment/domain/payment";
import { getCurrentPlan, getMatchTicketBalance, getQuota } from "@/features/payment/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "내 정보" };

/**
 * 내 정보 메뉴. 비슷한 것끼리 묶어 짧게 보여 준다(프로필 · 선호 조건 · 계정·앱).
 * 메뉴 이름은 열리는 화면의 제목과 같게 쓴다. 소개권·주문은 하단 탭(주문)에 있다.
 * 고칠 수 있는 것: 선호 조건, 프로필 사진, 소개 글(세 문항), 프로필 공개 설정, 비밀번호. 그 밖의 프로필 본문은 고치지 않는다.
 * onlyOpen: 승인 거절된 회원은 홈에서 다시 등록하므로 숨긴다. onlyActive: 승인 완료 회원만.
 */
const MENU_GROUPS = [
  {
    title: "내 프로필",
    items: [
      { href: "/me/preview",      label: "내 프로필 미리보기", onlyOpen: true, onlyActive: false },
      { href: "/me/photos",       label: "프로필 사진 수정",   onlyOpen: true, onlyActive: false },
      { href: PROFILE_TEXTS_PATH, label: "소개 글 수정",       onlyOpen: true, onlyActive: false }, // 소개 세 문항만
      { href: VISIBILITY_PATH,    label: "프로필 공개 설정",   onlyOpen: true, onlyActive: false },
    ],
  },
  {
    title: "선호 조건",
    items: [
      { href: PREFERENCES_PATH, label: "선호 조건", onlyOpen: true, onlyActive: false }, // 정하기 + 선호 조건 고르기(승인 완료 회원)
    ],
  },
  {
    title: "계정 · 앱",
    items: [
      { href: "/me/password", label: "비밀번호 변경",            onlyOpen: false, onlyActive: false },
      { href: APP_SETUP_PATH, label: "홈 화면 추가 · 알림 설정", onlyOpen: false, onlyActive: false },
      { href: "/inquiry",     label: "문의",                     onlyOpen: false, onlyActive: false },
    ],
  },
];

export default function MePage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">내 정보</h1>

      {/* 회원 정보가 필요한 카드만 기다린다. 나머지 화면은 바로 보인다. */}
      <Suspense fallback={<LoadingMark minHeight="6rem" />}>
        <MemberCard />
      </Suspense>

      <Suspense fallback={<LoadingMark minHeight="10rem" />}>
        <Menus />
      </Suspense>

      {/* 메뉴 목록 아래, 로그아웃·탈퇴 위: 계정 정리 버튼과 섞이지 않게 둔다 */}
      <OfflinePromoCard compact />

      <div className="flex items-center justify-center gap-4 py-2">
        <LogoutButton />
        <span className="text-zinc-300" aria-hidden="true">|</span>
        <WithdrawButton />
      </div>
    </>
  );
}

async function MemberCard() {
  const member = await getCurrentMember();

  // 승인 완료 회원은 지금 소개권·남은 소개 수·보유 매칭권을 함께 보여 준다(주문 탭과 같은 계산).
  const active  = member?.status === MEMBER_STATUS.ACTIVE;
  const [plan, quota, tickets, suspension] = active && member
    ? await Promise.all([getCurrentPlan(member.id), getQuota(member.id), getMatchTicketBalance(member.id), getMemberDeadline(member.id)])
    : [null, null, null, null];

  return (
    <section className="card-soft flex flex-col gap-4 rounded-3xl bg-white p-5">
      <div className="flex items-center gap-4">
      {member?.facePhotoId ? (
        <ZoomablePhoto name={member.name} photo={{ id: member.facePhotoId, kind: "face" }} className="btn-jelly flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full" />
      ) : (
        <span className="btn-jelly flex size-14 items-center justify-center overflow-hidden rounded-full text-xl font-extrabold text-white">{member?.name.slice(0, 1)}</span>
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-extrabold text-zinc-900">{member?.name}</span>
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">{member ? MEMBER_STATUS_LABEL[member.status] : ""}</span>
        </p>
        {suspension !== null ? (
          <Link href={SUSPENSION_INFO[suspension.cause].href} className="w-fit rounded-xl bg-amber-50 px-2.5 py-1 text-xs font-semibold leading-relaxed text-amber-900">
            ⏰ {memberDeadlineText(suspension.cause, !(await getMemberSuspensionPolicy()).noReply)} <b><Countdown deadline={suspension.at.toISOString()} initialNow={new Date().toISOString()} /></b> 남았어요 ›
          </Link>
        ) : null}
      </div>
      </div>
      {member ? <ScoreRow score={member.matchScore} /> : null}
      {quota !== null && tickets !== null ? (
        <Link href="/tickets" className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: "내 소개권",   value: plan ? plan.name : "없음" },
            { label: "남은 소개",   value: formatRemaining(quota.remaining) },
            { label: "보유 매칭권", value: `${tickets.remaining}장` },
          ].map((item) => (
            <span key={item.label} className="flex flex-col rounded-2xl bg-brand-50 px-2 py-2.5">
              <span className="truncate text-base font-extrabold text-zinc-900">{item.value}</span>
              <span className="text-[11px] text-zinc-500">{item.label}</span>
            </span>
          ))}
        </Link>
      ) : null}
    </section>
  );
}

async function ScoreRow({ score }: { score: number }) {
  const { chosenPoints, sortKeys } = await getRecommendSettings();

  return <MyScore score={score} chosenPoints={chosenPoints} usedForRanking={sortKeys.includes("score")} />;
}

async function Menus() {
  const member = await getCurrentMember();
  const open   = member?.status === MEMBER_STATUS.PENDING || member?.status === MEMBER_STATUS.ACTIVE;
  const groups = MENU_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((m) => (open || !m.onlyOpen) && (member?.status === MEMBER_STATUS.ACTIVE || !m.onlyActive)) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => (
        <section key={group.title} className="card-soft rounded-3xl bg-white px-2 pb-1 pt-3">
          <h2 className="px-3 pb-1 text-xs font-bold text-zinc-400">{group.title}</h2>
          <ul className="divide-y divide-zinc-100">
            {group.items.map((menu) => (
              <li key={menu.href}>
                <Link href={menu.href} className="flex items-center justify-between px-3 py-3 text-sm font-semibold text-zinc-800">
                  {menu.label}
                  <span aria-hidden="true" className="text-zinc-400">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
