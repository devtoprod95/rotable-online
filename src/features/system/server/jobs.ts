import "server-only";
import type { SystemJobKey } from "@/features/system/domain/system";
import { PUSH_KIND } from "@/features/push/domain/push";
import { expireNoReplyIntroductions, findMembersNearMatchDeadline, findMembersNearPrefDeadline, findMembersNearNoReplyDeadline, suspendPrefUnsavedMembers, suspendUnpaidMatchMembers } from "@/features/introduction/server/repository";
import { ADMIN_PUSH } from "@/features/push/domain/admin-push";
import { sendPushToAdmins, sendPushToMember } from "@/features/push/server/push";
import { ADMIN_MESSAGE_KEEP_DAYS, PUSH_KEEP_DAYS } from "@/features/push/domain/push-inbox";
import { purgeOldPushNotifications } from "@/features/push/server/push-repository";
import { runAutoIntroduce } from "@/features/introduction/server/auto-introduce";
import { purgeOldRecords } from "@/features/system/server/repository";
import { snapshotAndPurgeVisits } from "@/features/marketing/server/traffic";
import { purgeExpiredWithdrawals } from "@/features/member/server/repository";

/** 예약 작업의 실행 함수. key 는 src/features/system/domain/system.ts 의 SYSTEM_JOBS 와 같다. 결과 요약 문장을 돌려준다. */
export const JOB_HANDLERS: Record<SystemJobKey, () => Promise<string>> = {
  "purge-system-logs": async () => {
    const { logs, runs } = await purgeOldRecords();
    const visits        = await snapshotAndPurgeVisits();

    return `기록 ${logs}건, 실행 기록 ${runs}건, 접속 기록 ${visits.purged}건을 지웠어요(스냅샷 ${visits.rolled}건 저장).`;
  },
  "purge-push-notifications": async () => {
    const { members, admins } = await purgeOldPushNotifications();

    return `${PUSH_KEEP_DAYS}일(운영진이 직접 보낸 회원 알림은 ${ADMIN_MESSAGE_KEEP_DAYS}일)이 지난 푸시 알림 기록을 지웠어요(회원 ${members}건, 관리자 ${admins}건).`;
  },
  "purge-withdrawn-members": async () => `보관 기한이 지난 탈퇴 회원 ${await purgeExpiredWithdrawals()}명의 이름·연락처를 지웠어요.`,
  "auto-introduce": async () => {
    const { introduced, pairs } = await runAutoIntroduce();

    return `회원 ${introduced}명에게 소개 ${pairs}건을 보냈어요.`;
  },
  "suspend-unpaid-match": async () => {
    const { suspended: ids, applied } = await suspendUnpaidMatchMembers();
    for (const id of ids) {
      await sendPushToMember(id, PUSH_KIND.SUSPENDED);
    }
    for (const id of new Set(applied.map((a) => a.memberId))) {
      await sendPushToMember(id, PUSH_KIND.MATCH_CONFIRMED); // 돌려받은 매칭권이 다른 서로 매칭 희망에 바로 쓰임
    }

    if (ids.length > 0) {
      await sendPushToAdmins(ADMIN_PUSH.SUSPENDED, `매칭권 미구매로 ${ids.length}명이 정지되었어요. 상대가 구매했던 매칭권은 자동으로 돌려드렸어요.`);
    }

    return `매칭권 미구매 회원 ${ids.length}명을 정지했어요. 돌려받은 매칭권 ${applied.length}장을 다른 매칭에 썼어요.`;
  },
  "suspend-pref-unsaved": async () => {
    const ids = await suspendPrefUnsavedMembers();
    for (const id of ids) {
      await sendPushToMember(id, PUSH_KIND.SUSPENDED);
    }

    if (ids.length > 0) {
      await sendPushToAdmins(ADMIN_PUSH.SUSPENDED, `선호 조건을 저장하지 않아 ${ids.length}명이 정지되었어요.`);
    }

    return `선호 조건을 저장하지 않은 회원 ${ids.length}명을 정지했어요.`;
  },
  "remind-pref-unsaved": async () => {
    const ids = await findMembersNearPrefDeadline();
    for (const id of ids) {
      await sendPushToMember(id, PUSH_KIND.PREF_SOON);
    }

    return `선호 조건 저장 기한이 하루 남은 회원 ${ids.length}명에게 알림을 보냈어요.`;
  },
  "remind-unpaid-match": async () => {
    const ids = await findMembersNearMatchDeadline();
    for (const id of ids) {
      await sendPushToMember(id, PUSH_KIND.DEADLINE_SOON);
    }

    return `매칭권 결제 기한이 하루 남은 회원 ${ids.length}명에게 알림을 보냈어요.`;
  },
  "expire-no-reply": async () => {
    const { restored, suspended } = await expireNoReplyIntroductions();
    for (const id of restored) {
      await sendPushToMember(id, PUSH_KIND.NO_REPLY_BACK);
    }
    for (const id of suspended) {
      await sendPushToMember(id, PUSH_KIND.SUSPENDED);
    }

    if (suspended.length > 0) {
      await sendPushToAdmins(ADMIN_PUSH.SUSPENDED, `무응답으로 ${suspended.length}명이 정지되었어요. 상대가 구매했던 매칭권은 자동으로 돌려드렸어요.`);
    }

    return `무응답으로 ${suspended.length}명을 정지하고, ${restored.length}명에게 소개 수를 돌려줬어요.`;
  },
  "remind-no-reply": async () => {
    const ids = await findMembersNearNoReplyDeadline();
    for (const id of ids) {
      await sendPushToMember(id, PUSH_KIND.NO_REPLY_SOON);
    }

    return `답할 기한이 하루 남은 회원 ${ids.length}명에게 알림을 보냈어요.`;
  },
};
