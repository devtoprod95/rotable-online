import { vi } from "vitest";
import { guardMember } from "@/features/auth/server/member-api";
import { createIntroductions } from "@/features/introduction/server/repository";
import { GENDER, MEMBER_STATUS } from "@/features/member/domain/member-options";
import type { SessionMember } from "@/features/member/server/repository";
import { INTRO_RESPONSE, type IntroResponse } from "@/features/payment/domain/payment";
import { POST as respondToIntroductionRoute } from "@/app/api/member/introductions/[id]/respond/route";
import { POST as respondToChosenRoute } from "@/app/api/member/chosen/[id]/respond/route";
import { prisma } from "@/shared/server/prisma";
import { adminId } from "./db";
import { readyMember } from "./factory";

/** 이 회원이 로그인해서 요청한 것처럼 만든다(회원 API 의 로그인 확인만 대신한다. 나머지는 실제 코드가 실행된다). */
export function loginAs(memberId: number): void {
  vi.mocked(guardMember).mockResolvedValue({ id: memberId, status: MEMBER_STATUS.ACTIVE } as SessionMember);
}

const call = (route: typeof respondToIntroductionRoute, id: number, response: IntroResponse) =>
  route(new Request("http://test.local/api", { method: "POST", body: JSON.stringify({ response }) }), { params: Promise.resolve({ id: String(id) }) });

/** 운영진이 targetIds 를 memberId 에게 소개한다. 결과 문자열(ok · no_quota · invalid …)을 돌려준다. */
export async function introduce(memberId: number, targetIds: number[]) {
  return createIntroductions(memberId, targetIds, await adminId());
}

/** memberId 가 targetId 에게 받은 소개 행의 번호. */
export async function introIdOf(memberId: number, targetId: number): Promise<number> {
  const row = await prisma.matchIntroduction.findUniqueOrThrow({ where: { memberId_targetId: { memberId, targetId } }, select: { id: true } });

  return Number(row.id);
}

/** 받은 소개에 답한다(실제 응답 API). 응답 코드와 본문을 돌려준다. */
export async function respondToIntro(memberId: number, targetId: number, response: IntroResponse) {
  loginAs(memberId);
  const res = await call(respondToIntroductionRoute, await introIdOf(memberId, targetId), response);

  return { status: res.status, body: await res.json() };
}

/** 나를 선택한 분에게 답한다(실제 응답 API). partnerId 가 나를 매칭 희망한 행에 답한다. */
export async function respondToChosenBy(memberId: number, partnerId: number, response: IntroResponse) {
  loginAs(memberId);
  const res = await call(respondToChosenRoute, await introIdOf(partnerId, memberId), response);

  return { status: res.status, body: await res.json() };
}

/** 남자 한 명·여자 한 명을 이용권 지급까지 마친 상태로 만들고, 남자가 여자를 소개받게 한다. */
export async function introducedPair(): Promise<{ man: number; woman: number }> {
  const [man, woman] = [await readyMember(GENDER.MALE), await readyMember(GENDER.FEMALE)];
  expectOk(await introduce(man, [woman]));

  return { man, woman };
}

/** 서로 매칭 희망이 된 한 쌍: 남자가 소개받은 여자를 매칭 희망하고, 여자(나를 선택한 분)도 매칭 희망으로 답한다. */
export async function mutualPair(): Promise<{ man: number; woman: number }> {
  const pair = await introducedPair();
  expectStatus(await respondToIntro(pair.man, pair.woman, INTRO_RESPONSE.OK), 200);
  expectStatus(await respondToChosenBy(pair.woman, pair.man, INTRO_RESPONSE.OK), 200);

  return pair;
}

function expectOk(result: string): void {
  if (result !== "ok") {
    throw new Error(`소개하지 못했어요: ${result}`);
  }
}

function expectStatus(res: { status: number; body: unknown }, status: number): void {
  if (res.status !== status) {
    throw new Error(`응답 코드가 ${status} 이어야 하는데 ${res.status}: ${JSON.stringify(res.body)}`);
  }
}

export { INTRO_RESPONSE };
