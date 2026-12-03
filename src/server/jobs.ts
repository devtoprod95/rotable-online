import "server-only";
import type { SystemJobKey } from "@/domain/system";
import { suspendUnpaidMatchMembers } from "@/server/repositories/introduction";
import { purgeOldRecords } from "@/server/repositories/system";

/** 예약 작업의 실행 함수. key 는 src/domain/system.ts 의 SYSTEM_JOBS 와 같다. 결과 요약 문장을 돌려준다. */
export const JOB_HANDLERS: Record<SystemJobKey, () => Promise<string>> = {
  "purge-system-logs": async () => {
    const { logs, runs } = await purgeOldRecords();

    return `기록 ${logs}건, 실행 기록 ${runs}건을 지웠어요.`;
  },
  "suspend-unpaid-match": async () => {
    const count = await suspendUnpaidMatchMembers();

    return `매칭권 미구매 회원 ${count}명을 정지했어요.`;
  },
};
