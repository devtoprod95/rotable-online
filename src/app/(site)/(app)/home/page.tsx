import type { Metadata } from "next";
import { PICKS_PATH } from "@/features/member/domain/pref-items";
import { OfflinePromoCard } from "@/features/site/components/OfflinePromoCard";
import Link from "next/link";
import { InstallAppCard } from "@/features/pwa/components/InstallAppCard";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { GuideFlowButton } from "@/features/site/components/GuideFlowButton";
import { HomeMatchSummary } from "@/features/introduction/components/HomeMatchSummary";
import { OpeningNotice } from "@/features/introduction/components/OpeningNotice";
import { HOME_PROGRESS_STEP_COUNT, JOURNEY_STEPS, resolveJourneyStep } from "@/features/member/domain/member-journey";
import { MATCH_TAB_PATH } from "@/features/introduction/domain/match-tabs";
import { MATCH_HOLD_NOTICE, MATCH_TICKET_HOLD, MATCH_TICKET_HOLD_LABEL } from "@/features/payment/domain/match-ticket";
import { MEMBER_STATUS, MEMBER_STATUS_LABEL } from "@/features/member/domain/member-options";
import { getCurrentPlan, getMatchTicketBalance, getQuota } from "@/features/payment/server/repository";
import { getMatchTicketDeadline, getMatchTicketHold } from "@/features/introduction/server/repository";
import { Countdown } from "@/shared/components/Countdown";
import { SUSPENSION_INFO } from "@/features/introduction/domain/introduction-rules";
import { getSuspensionDeadline } from "@/features/introduction/server/repository";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "홈" };

/**
 * 홈. 가입 → 심사 대기 → 선호 선택 → 소개 → 서로 매칭 희망 → 결제 → 만남 순서(`src/features/member/domain/member-journey.ts`)에서
 * 회원이 지금 어디에 있는지 보여 준다.
 *
 * 회원 정보가 필요한 부분(인사 카드·진행 상황)만 페이지 안의 Suspense 로 감싸고, 나머지는 바로 그린다.
 * 탭 이동은 transition 이라 이미 화면에 있던 Suspense(layout·loading.tsx)는 fallback 을 다시 보여주지 않는다.
 * 그래서 기다려야 하는 부분은 새로 그려지는 페이지 안에 Suspense 를 둔다. (없으면 Next 가 "uncached data" 경고를 띄운다)
 */
export default function HomePage() {
  return (
    <>
      <Suspense fallback={<LoadingMark />}>
        <MemberStatus />
      </Suspense>
    </>
  );
}

async function MemberStatus() {
  const member  = await getCurrentMember();

  // 승인이 거절된 회원: 진행 상황 대신 거절 상태와 사유, 다시 요청하는 방법을 보여 준다.
  if (member?.status === MEMBER_STATUS.REJECTED) {
    return (
      <>
        <section className="rounded-3xl bg-zinc-800 p-6 text-white shadow-lg">
          <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold">승인 거절</span>
          <h1 className="mt-3 text-2xl font-extrabold">{member.name}님, 승인이 거절되었어요</h1>
          <p className="mt-2 text-sm leading-relaxed opacity-90">
            운영진이 가입 정보를 꼼꼼히 살펴봤어요. 아래 사유를 확인하고 내용을 보완해 다시 등록해 주시면 운영진이 다시 확인해 드려요.
          </p>
        </section>

        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">거절 사유</h2>
          <p className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-brand-50/60 p-4 text-sm leading-relaxed text-zinc-800">{member.rejectReason}</p>
        </section>

        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">다시 승인 요청하기</h2>
          <p className="mb-4 mt-1 text-sm leading-relaxed text-zinc-500">
            기존에 등록한 내용을 불러와 보완한 뒤 다시 등록해 주세요.
          </p>
          <Link href="/reapply" className={primaryButtonClass + " block text-center"}>
            보완해서 다시 등록하기
          </Link>
        </section>
      </>
    );
  }

  const active   = member?.status === MEMBER_STATUS.ACTIVE;
  const pick     = active ? await getPrefPickState(member.id) : null;
  const plan     = active ? await getCurrentPlan(member.id) : null;
  const paid     = plan !== null;
  const hold     = active ? await getMatchTicketHold(member.id) : null; // 매칭권 미구매
  const deadline = active && hold === MATCH_TICKET_HOLD.UNPAID ? await getMatchTicketDeadline(member.id) : null; // 지나면 정지된다
  const noReply  = active && hold === null ? await getSuspensionDeadline(member.id) : null; // 묶이지 않았을 때: 받은 소개·나를 선택한 분 무응답 정지 예정
  const picked   = pick?.done ? pick.items.filter((item) => pick.picks.includes(item.key)) : []; // 고른 선호 조건(이름과 정한 값)
  const full     = active && paid; // 승인 완료 + 결제 완료: 매칭 현황을 맨 위에 두는 홈
  const current  = member === null ? 0 : resolveJourneyStep(member.status, paid, pick?.done ?? false);
  const step     = JOURNEY_STEPS[current];

  // 승인 완료 회원의 인사 카드에는 지금 이용권 등급과 남은 소개 수, 보유 매칭권을 함께 보여 준다.
  const ticket = active && paid ? { plan: plan.name, remaining: (await getQuota(member.id)).remaining, matchTickets: (await getMatchTicketBalance(member.id)).remaining } : null;

  return (
    <>
      {/* 매칭권 미구매로 묶였으면 무엇보다 먼저 알린다: 매칭권을 사야만 서비스를 계속 이용할 수 있다(src/features/payment/domain/match-ticket.ts). */}
      {hold !== null ? (
        <Link href={MATCH_TAB_PATH.MUTUAL} className="block rounded-3xl border-2 border-brand-400 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(255,45,138,0.45)]">
          <span className="inline-block rounded-full bg-brand-500 px-3 py-1 text-xs font-extrabold text-white">🔒 {MATCH_TICKET_HOLD_LABEL[hold]}</span>
          <p className="mt-2 text-base font-extrabold text-zinc-900">{MATCH_HOLD_NOTICE[hold].title}</p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">{MATCH_HOLD_NOTICE[hold].body}</p>
          {deadline !== null ? (
            <p className="mt-1 text-sm font-bold text-brand-700">⏰ 매칭권을 구매하지 않으면 이용이 정지돼요. <Countdown deadline={deadline.toISOString()} initialNow={new Date().toISOString()} /> 남았어요.</p>
          ) : null}
          <span className={primaryButtonClass + " mt-4 block text-center"}>{hold === MATCH_TICKET_HOLD.UNPAID ? "매칭권 구매하러 가기" : "매칭권 결제 보기"}</span>
        </Link>
      ) : null}

      {/* 답하지 않아 정지될 예정이면 맨 위에 알린다(매칭권 미구매 안내와 같은 자리, 같은 규칙 getSuspensionDeadline). */}
      {noReply !== null ? (
        <Link href={SUSPENSION_INFO[noReply.cause].href} className="block rounded-3xl border-2 border-amber-300 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(245,158,11,0.45)]">
          <span className="inline-block rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-white">⏰ 이용 정지 예정</span>
          <p className="mt-2 text-base font-extrabold text-zinc-900">{SUSPENSION_INFO[noReply.cause].text}</p>
          <p className="mt-1 text-sm font-bold text-amber-800"><Countdown deadline={noReply.at.toISOString()} initialNow={new Date().toISOString()} /> 남았어요.</p>
          <span className={primaryButtonClass + " mt-4 block text-center"}>{SUSPENSION_INFO[noReply.cause].action}</span>
        </Link>
      ) : null}

      {/* 오픈 초기 안내: 소개가 늦어질 수 있다. 심사 대기·승인 완료 회원이 소개를 기다리는 동안 보이고, X 로 닫을 수 있다(문구 원본은 OPENING_NOTICE). */}
      {member?.status === MEMBER_STATUS.PENDING || active ? <OpeningNotice dismissible /> : null}

      {/* 승인 완료 회원은 헤더(로고) 바로 아래에 알약 배너로 둔다: 처음 온 회원이 서비스 흐름을 놓치지 않도록 눈에 띄게. */}
      {active ? <GuideFlowButton compact /> : null}
      <InstallAppCard />

      {/* 승인 완료 + 결제 완료 회원의 우선순위: (매칭권 미구매 안내) > 서로 매칭 희망 > 새로 도착한 소개 = 나를 선택한 분 > 인삿말 = 진행 안내. 선호 조건을 아직 못 골랐다면 그 안내가 먼저다. */}
      {pick !== null && pick.paid && !pick.done ? (
        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">{pick.picks.length === 0 ? "중요하게 보는 선호 조건을 골라 주세요" : "선호 조건을 다시 골라 주세요"}</h2>
          <p className="mb-4 mt-1 text-sm leading-relaxed text-zinc-500">
            {pick.picks.length === 0
              ? `내가 정한 선호 조건 중에서 가장 중요한 ${pick.required}개를 골라 주세요. 고르면 소개가 시작돼요.`
              : `이용권이 바뀌어 고를 수 있는 선호 조건이 ${pick.required}개가 됐어요. ${pick.required}개를 다시 골라 주세요. 고르면 소개가 이어져요.`}
          </p>
          <Link href={PICKS_PATH} className={primaryButtonClass + " block text-center"}>
            선호 조건 고르기
          </Link>
        </section>
      ) : null}

      {full ? <HomeMatchSummary memberId={member.id} /> : null}

      {full ? (
        <section className="card-soft rounded-3xl bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-zinc-900">{member?.name}님, 안녕하세요 👋</h1>
              <p className="mt-1 text-sm font-bold text-brand-600">{step.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">{step.description}</p>
            </div>
            <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{member ? MEMBER_STATUS_LABEL[member.status] : ""}</span>
          </div>
          {ticket ? (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link href="/tickets" className="flex flex-col rounded-2xl bg-brand-50/70 px-3 py-2.5">
                <span className="text-[11px] font-semibold text-zinc-500">{ticket.plan} 이용권</span>
                <span className="text-sm font-extrabold text-zinc-900">남은 소개 {ticket.remaining}명</span>
              </Link>
              {picked.length === 0 ? (
                <Link href={PICKS_PATH} className="flex flex-col rounded-2xl bg-brand-50/70 px-3 py-2.5">
                  <span className="text-[11px] font-semibold text-zinc-500">선호 조건</span>
                  <span className="text-sm font-extrabold text-zinc-900">고르기 ›</span>
                </Link>
              ) : (
                <Link href={PICKS_PATH} className="flex flex-col rounded-2xl bg-brand-50/70 px-3 py-2.5">
                  <span className="text-[11px] font-semibold text-zinc-500">중요하게 보는 조건</span>
                  <span className="text-sm font-extrabold text-zinc-900">{picked.length}개 · 보기 ›</span>
                </Link>
              )}
              <Link href="/tickets" className="col-span-2 flex items-center justify-between rounded-2xl bg-brand-50/70 px-3 py-2.5">
                <span className="text-[11px] font-semibold text-zinc-500">보유 매칭권</span>
                <span className="text-sm font-extrabold text-zinc-900">{ticket.matchTickets}장</span>
              </Link>
            </div>
          ) : null}
          {picked.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {picked.map((item) => (
                <li key={item.key} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                  {item.label} <span className="font-semibold text-zinc-700">{item.value}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : (
        <section className="btn-jelly rounded-3xl p-6 text-white">
          <p className="text-sm font-semibold opacity-90">{member ? MEMBER_STATUS_LABEL[member.status] : ""}</p>
          <h1 className="mt-1 text-2xl font-extrabold">{member?.name}님, 안녕하세요 👋</h1>
          <p className="mt-3 text-base font-bold">{step.title}</p>
          <p className="mt-1 text-sm leading-relaxed opacity-95">{step.description}</p>
          {ticket ? (
            <div className="mt-4 flex flex-col gap-2">
              <Link href="/tickets" className="flex items-center justify-between rounded-2xl bg-white/20 px-4 py-3 text-sm font-bold">
                <span>{ticket.plan} 이용권 · 남은 소개 {ticket.remaining}명 · 매칭권 {ticket.matchTickets}장</span>
                <span aria-hidden="true">›</span>
              </Link>
              <Link href={PICKS_PATH} className="flex items-center justify-between rounded-2xl bg-white/20 px-4 py-3 text-sm font-bold">
                <span>선호 조건 고르기</span>
                <span aria-hidden="true">›</span>
              </Link>
            </div>
          ) : null}
        </section>
      )}

      {/* 승인 완료 뒤 이용권 구매 전: 구매 안내로 보낸다(계좌이체·프립으로 구매하고 오픈채팅에 남기면 운영진이 지급한다). */}
      {active && !paid ? (
        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">이용권을 구매해 주세요</h2>
          <p className="mb-4 mt-1 text-sm leading-relaxed text-zinc-500">
            이용권과 함께 고를 선호 조건 수를 정해 구매해 주세요. 운영진이 확인하면 소개가 시작돼요.
          </p>
          <Link href="/tickets" className={primaryButtonClass + " block text-center"}>
            이용권 보러 가기
          </Link>
        </section>
      ) : null}

      {member?.reapplied ? (
        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">다시 승인을 요청했어요</h2>
          <p className="mt-1 text-sm text-zinc-500">보내 주신 내용을 운영진이 확인하고 있어요. 결과가 나오면 이 화면에서 알려 드릴게요.</p>
        </section>
      ) : null}

      {/* 승인 완료 회원에게는 진행 상황 대신 소개·선택 현황을 보여 준다. */}
      {member?.status !== MEMBER_STATUS.ACTIVE && current < HOME_PROGRESS_STEP_COUNT && (
        <section className="card-soft rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">진행 상황</h2>
          <ol className="mt-4 flex items-start">
            {/* step: 원래 단계 번호(current 와 비교), index: 막대에서의 순서(번호 표시·연결선). 결제 단계처럼 hideInProgress 인 단계는 뺀다. */}
            {JOURNEY_STEPS.slice(0, HOME_PROGRESS_STEP_COUNT)
              .map((item, step) => ({ item, step }))
              .filter(({ item }) => !("hideInProgress" in item))
              .map(({ item, step }, index) => (
              <li key={item.label} className="relative flex flex-1 flex-col items-center gap-2 text-center">
                {/* 앞 단계와 이어지는 줄. 이미 지난 구간(이 단계 포함 현재까지)은 브랜드색, 아직 안 온 구간은 회색 */}
                {index > 0 ? (
                  <span
                    aria-hidden="true"
                    className={"absolute top-3.5 right-1/2 h-0.5 w-full -translate-y-1/2 " + (step <= current ? "bg-brand-500" : "bg-zinc-200")}
                  />
                ) : null}
                <span
                  className={
                    "relative z-10 flex size-7 items-center justify-center rounded-full text-xs font-bold " +
                    (step < current
                      ? "bg-brand-500 text-white"
                      : step === current
                        ? "border-2 border-brand-500 bg-white text-brand-600"
                        : "bg-zinc-100 text-zinc-400")
                  }
                >
                  {step < current ? "✓" : index + 1}
                </span>
                <span className={"text-[10px] leading-tight font-semibold " + (step === current ? "text-brand-600" : "text-zinc-500")}>
                  {item.label}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 승인 전에는 진행 상황 아래에 둔다. (승인 완료 회원은 헤더 바로 아래) */}
      {member?.status !== MEMBER_STATUS.ACTIVE ? <GuideFlowButton /> : null}

      {/* 홈 맨 아래: 소개를 기다리는 동안 오프라인 만남도 안내한다 */}
      <OfflinePromoCard compact />
    </>
  );
}
