import Link from "next/link";
import { PICKS_PATH } from "@/features/member/domain/pref-items";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense, type ReactNode } from "react";
import { MatchesSeenMarker } from "@/features/introduction/components/MatchesSeenMarker";
import { MatchesTabs } from "@/features/introduction/components/MatchesTabs";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { MATCH_TAB_PATH } from "@/features/introduction/domain/match-tabs";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { MUTUAL_LABEL } from "@/features/payment/domain/payment";
import { getMatchCounts, getSuspensionDeadline, listVisibleMutuals } from "@/features/introduction/server/repository";
import { SUSPENSION_INFO } from "@/features/introduction/domain/introduction-rules";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { getCurrentMember } from "@/features/auth/server/session";

/**
 * 매칭 공통 틀. 소개를 받으려면 승인과 선호 선택이 끝나야 해서, 아직이면 지금 무엇을 하면 되는지 먼저 안내한다.
 * 준비가 끝난 회원에게는 탭(서로 매칭 희망 / 받은 소개 / 나를 선택한 분 / 내가 선택한 분)을 보여 주고, 내용은 탭마다 주소가 따로 있는 페이지가 그린다.
 */
export default function MatchesLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">매칭</h1>
      <Suspense fallback={<LoadingMark />}>
        <MatchesShell>{children}</MatchesShell>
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

async function MatchesShell({ children }: { children: ReactNode }) {
  const member = await getCurrentMember();

  if (member?.status === MEMBER_STATUS.REJECTED) {
    return <Notice title="승인이 거절되었어요" body="홈에서 거절 사유를 확인하고 내용을 보완해 다시 등록해 주세요." href="/home" action="홈으로" />;
  }

  if (member?.status !== MEMBER_STATUS.ACTIVE) {
    return <Notice title="심사 대기 중이에요" body="운영진이 확인을 마치면 선호 조건을 고르고 소개를 받을 수 있어요." />;
  }

  const [pick, counts, mutuals, suspension] = await Promise.all([getPrefPickState(member.id), getMatchCounts(member.id), listVisibleMutuals(member.id), getSuspensionDeadline(member.id)]); // 서로 기다리지 않게 함께 읽는다
  const urgentHref                          = suspension === null ? null : SUSPENSION_INFO[suspension.cause].href; // 정지 예정 원인을 풀 수 있는 탭
  const mutualCount                         = { count: mutuals.length, hasNew: mutuals.some((m) => m.isNew) }; // 목록과 같은 기준(연락처 공개 3일 뒤 숨김)
  if (pick !== null && !pick.paid) {
    return <Notice title="이용권 결제가 먼저 필요해요" body="이용권을 결제하고 운영진이 확인하면 선호 조건을 고르고 소개를 받을 수 있어요." href="/tickets" action="이용권 보러 가기" />;
  }

  if (pick !== null && !pick.done) {
    return (
      <Notice
        title="선호 조건을 먼저 골라 주세요"
        body={`내가 정한 선호 조건 중에서 가장 중요한 ${pick.required}개를 고르면 소개가 시작돼요. 아직 선택을 마치지 않았어요.`}
        href={PICKS_PATH}
        action="선호 조건 고르기"
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <MatchesSeenMarker />
      <MatchesTabs
        tabs={[
          { href: MATCH_TAB_PATH.MUTUAL,   label: MUTUAL_LABEL,     ...mutualCount,     urgent: urgentHref === MATCH_TAB_PATH.MUTUAL },
          { href: MATCH_TAB_PATH.RECEIVED, label: "받은 소개",      ...counts.received, urgent: urgentHref === MATCH_TAB_PATH.RECEIVED },
          { href: MATCH_TAB_PATH.CHOSEN,   label: "나를 선택한 분", ...counts.chosenMe, urgent: urgentHref === MATCH_TAB_PATH.CHOSEN },
          { href: MATCH_TAB_PATH.MINE,     label: "내가 선택한 분", ...counts.mine,     urgent: urgentHref === MATCH_TAB_PATH.MINE },
        ]}
      />
      {children}
    </div>
  );
}
