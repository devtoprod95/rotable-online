import Link from "next/link";
import { MemberHistoryButton } from "@/features/introduction/components/MemberHistoryButton";
import { AutoSuspendButton } from "@/features/member/components/AutoSuspendSetting";
import { MemberQuickView } from "@/features/member/components/MemberQuickView";
import { ImpersonateButton } from "@/features/auth/components/ImpersonateButton";
import { MemberIntroductionButton } from "@/features/introduction/components/MemberIntroductionButton";
import { ProductRevokeButton } from "@/features/payment/components/ProductRevokeButton";
import { MemberGrantButton } from "@/features/payment/components/GrantSelection";
import { INTRO_NEEDED_HINT, SUSPENSION_INFO, shortTimeLeft, type SuspensionCause } from "@/features/introduction/domain/introduction-rules";
import { HintTip } from "@/shared/components/admin/HintTip";
import { MEMBER_STATUS, type MemberStatus } from "@/features/member/domain/member-options";
import type { AdminMemberSummary } from "@/features/member/server/repository/admin-list";
import { MatchTicketHoldBadge } from "@/features/payment/components/MatchTicketHoldBadge";
import type { MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { formatDateTime } from "@/shared/lib/format-date";
import { formatRemaining } from "@/features/payment/domain/payment";

/** 관리자 회원 목록의 행 조각(활동 시각·이용 배지·소개 정보·작업 버튼). PC 표와 모바일 카드가 같이 쓴다. */

/** 대행 로그인은 회원 화면에 들어갈 수 있는 회원(정지·탈퇴 제외)만 된다. */
/** "선호 조건 저장 전" 배지 설명. 판정 원본은 member_accounts.pref_picks_saved_at(회원 화면·소개 API 와 같다). */
const PICKS_UNSAVED_HINT = "소개권은 있지만 회원이 선호 조건 화면에서 선호 조건을 아직 저장하지 않았어요(0개 저장도 저장이에요). 저장해야 소개 필요가 되고 소개할 수 있어요.";

const canImpersonate = (status: MemberStatus): boolean => status !== MEMBER_STATUS.SUSPENDED && status !== MEMBER_STATUS.WITHDRAWN;

type ActivityMember = Pick<AdminMemberSummary, "createdAt" | "lastLoginAt" | "lastActiveAt" | "status" | "suspendedAt">;

export function MemberActivity({ member }: { member: ActivityMember }) {
  const { createdAt, lastLoginAt, lastActiveAt, status, suspendedAt } = member;
  return (
    <div className="text-secondary small">
      <div>가입 {formatDateTime(createdAt)}</div>
      <div>최근 로그인 {lastLoginAt ? formatDateTime(lastLoginAt) : "기록 없음"}</div>
      <div>최근 활동 {formatDateTime(lastActiveAt)}</div>
      {status === MEMBER_STATUS.SUSPENDED ? <div>정지 일시 {suspendedAt ? formatDateTime(suspendedAt) : "기록 없음"}</div> : null}
    </div>
  );
}

type IntroInfoMember = { status: MemberStatus; remaining: number; lastIntroAt: Date | null; needsIntro: boolean; picksUnsaved: boolean; score: number; ticketHold: MatchTicketHold | null; suspension: { at: Date; cause: SuspensionCause } | null; matchTickets: number; planName: string | null };

/** 이용 요약 배지: 지금 소개권 · 남은 소개 · 보유 매칭권(0 이면 회색). PC 표와 모바일 카드가 같이 쓴다. */
function UsageBadges({ member }: { member: IntroInfoMember }) {
  return (
    <div className="d-flex flex-wrap gap-1">
      <span className="badge bg-blue-lt" title="지금 쓰는 소개권"><i className="ti ti-ticket me-1" aria-hidden="true" />{member.planName ?? "소개권 없음"}</span>
      <span className={`badge ${member.remaining > 0 ? "bg-green-lt" : "bg-secondary-lt"}`} title="남은 소개 수">소개 {Number.isFinite(member.remaining) ? member.remaining : "무제한"}</span>
      <span className={`badge ${member.matchTickets > 0 ? "bg-purple-lt" : "bg-secondary-lt"}`} title="보유 매칭권"><i className="ti ti-hearts me-1" aria-hidden="true" />매칭권 {member.matchTickets}</span>
    </div>
  );
}

/** 마지막 소개가 몇 시간·며칠 전인지. */
export function introAgo(lastIntroAt: Date | null, now: Date): string {
  const hours = lastIntroAt === null ? null : Math.floor((now.getTime() - lastIntroAt.getTime()) / 3_600_000);

  return hours === null ? "소개 없음" : hours < 24 ? `${hours}시간 전` : `${Math.floor(hours / 24)}일 전`;
}

/**
 * 모바일 카드의 이용 정보. 말풍선(HintTip)은 터치에서 쓰기 어려우므로 쓰지 않고,
 * 정지 예정은 원인·남은 시간·정지 시각을 눈에 띄는 상자로 바로 보여 준다.
 */
export function MemberMobileInfo({ member, now }: { member: IntroInfoMember; now: Date }) {
  const info = member.suspension ? SUSPENSION_INFO[member.suspension.cause] : null;

  return (
    <div className="d-flex flex-column gap-1 mt-2">
      {member.suspension && info ? (
        <div className="rounded bg-red-lt px-2 py-1 small">
          <b>⏰ {info.short}</b> · {shortTimeLeft(member.suspension.at, now)} 남음
          <div className="text-secondary">{formatDateTime(member.suspension.at)} 정지 예정</div>
        </div>
      ) : null}
      <UsageBadges member={member} />
      {member.needsIntro || member.picksUnsaved || showHold(member) ? (
        <div className="d-flex flex-wrap gap-1">
          {member.needsIntro ? <HintTip text={INTRO_NEEDED_HINT}><span className="badge bg-orange-lt">소개 필요</span></HintTip> : null}
          {member.picksUnsaved ? <span className="badge bg-yellow-lt"><i className="ti ti-list-check me-1" aria-hidden="true" />선호 조건 저장 전</span> : null}
          {showHold(member) ? <MatchTicketHoldBadge hold={member.ticketHold} /> : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * 매칭권 미구매 배지를 따로 보일지. 미구매로 묶이면 정지 예정(원인 match_unpaid)도 함께 생기고 그 배지가 같은 이름("매칭권 미구매")에 남은 시간까지 보여 주므로,
 * 둘이 겹칠 때는 정지 예정 배지만 보인다(같은 상태가 두 번 보이지 않게).
 */
const showHold = (member: { ticketHold: MatchTicketHold | null; suspension: { cause: SuspensionCause } | null }): boolean =>
  member.ticketHold !== null && member.suspension?.cause !== "match_unpaid";

/** 정지 예정 배지: 원인과 남은 시간을 짧게 보여 주고, 마우스를 올리거나 누르면 정지 시각과 할 일을 보여 준다. */
function SuspensionBadge({ suspension, now }: { suspension: { at: Date; cause: SuspensionCause } | null; now: Date }) {
  if (suspension === null) {
    return null;
  }

  const info = SUSPENSION_INFO[suspension.cause];

  return (
    <HintTip text={`${formatDateTime(suspension.at)}에 정지 예정 · ${info.text}`}>
      <span className="badge bg-red-lt text-wrap text-start">⏰ {info.short} · {shortTimeLeft(suspension.at, now)}</span>
    </HintTip>
  );
}

/**
 * 소개·이용 정보. 승인 완료 회원만 보여 준다.
 * 한 줄 요약(소개권 · 남은 소개 · 매칭권)을 먼저 두고, 상태 배지(소개 필요 · 매칭권 미구매 · 정지 예정)를 그 아래에, 마지막 소개·점수는 작은 글씨로 둔다.
 */
export function MemberIntroInfo({ member, now }: { member: IntroInfoMember; now: Date }) {
  if (member.status !== MEMBER_STATUS.ACTIVE) {
    return <span className="text-secondary">-</span>;
  }

  const ago = introAgo(member.lastIntroAt, now);

  return (
    <div className="d-flex flex-column gap-1 small">
      <UsageBadges member={member} />
      {member.needsIntro || member.picksUnsaved || member.ticketHold || member.suspension ? (
        <div className="d-flex flex-wrap gap-1">
          {member.needsIntro ? <HintTip text={INTRO_NEEDED_HINT}><span className="badge bg-orange-lt">소개 필요</span></HintTip> : null}
          {member.picksUnsaved ? <HintTip text={PICKS_UNSAVED_HINT}><span className="badge bg-yellow-lt"><i className="ti ti-list-check me-1" aria-hidden="true" />선호 조건 저장 전</span></HintTip> : null}
          {showHold(member) ? <MatchTicketHoldBadge hold={member.ticketHold} /> : null}
          <SuspensionBadge suspension={member.suspension} now={now} />
        </div>
      ) : null}
      <div className="text-secondary">마지막 소개 {ago} · 점수 {member.score}</div>
    </div>
  );
}

export function MemberActions({ member, canIntroduce, canGrant, canApprove }: { member: { id: number; name: string; status: MemberStatus; autoSuspendExempt: boolean; ticketHold: MatchTicketHold | null; planName: string | null; remaining: number; prefPickLimit: number; matchTickets: number }; canIntroduce: boolean; canGrant: boolean; canApprove: boolean }) {
  const manage    = canImpersonate(member.status);
  const quick     = member.status !== MEMBER_STATUS.WITHDRAWN;
  const intro     = manage && canIntroduce && member.status === MEMBER_STATUS.ACTIVE && member.ticketHold === null;
  const revoke    = canGrant && quick && member.planName !== null; // 받은 소개권이 있는 회원만(결제 관리 권한)
  const grant     = canGrant && (member.status === MEMBER_STATUS.ACTIVE || member.status === MEMBER_STATUS.PENDING); // 지급할 수 있는 상태(서버 grantToMembers 와 같은 기준)
  // PC 에서는 버튼을 두 개씩 둔다. 짧은 버튼이 홀수면 마지막 하나가 한 줄을 다 써서 옆이 비지 않게 한다(글자가 긴 이력 버튼은 늘 맨 아래 한 줄).
  const shorts    = (quick ? 1 : 0) + 1 + (intro ? 1 : 0) + (manage ? 1 : 0);
  const lastWide  = shorts % 2 === 1;
  const wideClass = (isLast: boolean): string => (isLast && lastWide ? "adm-btn-wide" : "");

  return (
    <div className="adm-btn-grid">
      {quick ? <MemberQuickView memberId={member.id} /> : null}
      <Link href={`/admin/members/${member.id}`} className={`btn btn-primary btn-sm text-nowrap ${wideClass(!intro && !manage)}`}>
        <i className="ti ti-edit me-1" aria-hidden="true" />수정
      </Link>
      {intro ? <div className={wideClass(!manage)}><MemberIntroductionButton memberId={member.id} memberName={member.name} /></div> : null}
      {manage ? <div className={wideClass(true)}><ImpersonateButton memberId={member.id} /></div> : null}
      {manage && canIntroduce ? (
        <div className="adm-btn-wide"><MemberHistoryButton memberId={member.id} className="btn btn-outline-secondary btn-sm text-nowrap w-100" /></div>
      ) : null}
      {grant ? <div className="adm-btn-wide"><MemberGrantButton id={member.id} name={member.name} planName={member.planName} remaining={formatRemaining(member.remaining)} picks={member.prefPickLimit} matchHeld={member.matchTickets} /></div> : null}
      {revoke ? <div className="adm-btn-wide"><ProductRevokeButton memberId={member.id} memberName={member.name} /></div> : null}
      {canApprove && member.status !== MEMBER_STATUS.WITHDRAWN ? (
        <div className="adm-btn-wide adm-auto-suspend">
          <AutoSuspendButton memberId={member.id} memberName={member.name} exempt={member.autoSuspendExempt} />
        </div>
      ) : null}
    </div>
  );
}
