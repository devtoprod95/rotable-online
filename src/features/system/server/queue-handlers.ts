import "server-only";
import type { QueueJobName } from "@/features/system/domain/system";

/** 큐 작업의 실행 함수. 이름은 src/features/system/domain/system.ts 의 QUEUE_JOBS 와 같다. 처리 결과 요약을 돌려준다(실패하면 throw → 자동 재시도). */
export const QUEUE_HANDLERS: Record<QueueJobName, (data: unknown) => Promise<string>> = {
  "test-job": async () => "테스트 작업을 처리했어요.",
};
