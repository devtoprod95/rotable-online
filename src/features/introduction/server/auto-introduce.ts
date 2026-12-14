import "server-only";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { MAX_INTRODUCE, needsIntroduction } from "@/features/introduction/domain/introduction-rules";
import { PUSH_KIND } from "@/features/push/domain/push";
import { INTRO_RESPONSE, INTRO_SOURCE } from "@/features/payment/domain/payment";
import { createIntroductions, findMatchTicketHolds, listIntroCandidates } from "@/features/introduction/server/repository";
import { readRecommendSettings } from "@/features/introduction/server/recommend-settings";
import { computeQuotas } from "@/features/payment/server/repository";
import { sendPushToMember } from "@/features/push/server/push";
import { MEMBER_EVENT } from "@/features/system/domain/realtime";
import { publishToMember } from "@/features/system/server/realtime";
import { notifyAdmin } from "@/features/system/server/telegram";
import { prisma } from "@/shared/server/prisma";

/**
 * 자동 소개(예약 작업 auto-introduce). 소개가 필요한 회원(needsIntroduction: 승인 완료 · 남은 소개 있음 · 선호 조건 저장 · 마지막 소개 후 INTRO_INTERVAL_HOURS 경과)에게
 * 운영진이 소개하기 화면에서 보는 "시스템 추천"(선호 조건을 모두 충족한 후보)을 그대로 소개한다. 판정·추천·소개 만들기는 모두 기존 한 곳의 규칙을 쓴다.
 * - 아직 답하지 않은 받은 소개가 남은 회원은 건너뛴다(답할 기한 안에 소개가 쌓여 정지되는 일을 막는다).
 * - 매칭권 미구매로 묶인 회원, 추천할 후보가 없는 회원도 건너뛴다. 후보가 모자라면 있는 만큼만 소개한다.
 * - 소개 행의 admin_id 는 NULL(시스템)이다. 소개되면 회원에게 푸시를 보내고, 운영진 텔레그램에 소개 정보를 간략히 보낸다.
 * 요청 밖에서 도므로 캐시 함수(getRecommendSettings)를 쓰지 않고 설정을 직접 읽는다.
 */
const TELEGRAM_MAX_LINES = 30;

export interface AutoIntroResult {
  introduced: number; // 소개를 받은 회원 수
  pairs:      number; // 만든 소개 수
}

export async function runAutoIntroduce(): Promise<AutoIntroResult> {
  const members = await prisma.memberAccount.findMany({
    where:   { status: MEMBER_STATUS.ACTIVE, prefPicksSavedAt: { not: null }, profile: { isNot: null } },
    select:  { id: true, profile: { select: { name: true, gender: true, birthYear: true, region: true } } },
  });
  const ids    = members.map((m) => Number(m.id));
  const now    = new Date();
  const [quotas, holds, pending] = await Promise.all([
    computeQuotas(prisma, ids),
    findMatchTicketHolds(ids),
    prisma.matchIntroduction.groupBy({ by: ["memberId"], where: { memberId: { in: ids }, source: INTRO_SOURCE.ADMIN, response: INTRO_RESPONSE.NONE, returnedAt: null }, _count: { _all: true } }),
  ]);
  const waiting = new Set(pending.map((p) => Number(p.memberId)));

  // 오래 기다린 회원부터 소개한다(소개받은 적 없는 회원이 맨 앞).
  const targets = members
    .filter((m) => m.profile !== null && !holds.has(Number(m.id)) && !waiting.has(Number(m.id)) && needsIntroduction({ status: MEMBER_STATUS.ACTIVE, ...quotas.get(Number(m.id))!, picksSaved: true }, now))
    .sort((a, b) => (quotas.get(Number(a.id))!.lastIntroAt?.getTime() ?? 0) - (quotas.get(Number(b.id))!.lastIntroAt?.getTime() ?? 0));

  const settings = await readRecommendSettings();
  const lines: string[] = [];
  let pairs = 0;
  let introduced = 0;

  for (const m of targets) {
    const id     = Number(m.id);
    const gender = m.profile!.gender as "M" | "F";
    const list   = await listIntroCandidates(id, gender, Math.min(quotas.get(id)!.remaining, MAX_INTRODUCE), { settings });
    const picks  = list.recommended;
    if (picks.length === 0) {
      continue;
    }

    const result = await createIntroductions(id, picks.map((p) => p.id), null);
    if (result !== "ok") {
      console.warn(`[auto-introduce] 회원 ${id} 소개를 건너뛰었어요: ${result}`);
      continue;
    }

    introduced += 1;
    pairs      += picks.length;
    lines.push(`• ${m.profile!.name}(${gender === "M" ? "남" : "여"} ${m.profile!.birthYear}년생 ${m.profile!.region}) → ${picks.map((p) => `${p.name}(${p.birthYear}·${p.region})`).join(", ")}`);

    await publishToMember(id, MEMBER_EVENT.INTRODUCTION);
    await sendPushToMember(id, PUSH_KIND.INTRODUCTION);
  }

  if (lines.length > 0) {
    const shown = lines.slice(0, TELEGRAM_MAX_LINES);
    const more  = lines.length > shown.length ? `\n…외 ${lines.length - shown.length}명` : "";
    await notifyAdmin(`💌 자동 소개 ${introduced}명 · ${pairs}건\n${shown.join("\n")}${more}`);
  }

  return { introduced, pairs };
}
