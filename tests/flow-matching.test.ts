/**
 * 기능 테스트 3: 서로 매칭 희망 → 매칭권 → 연락처 공개 → 기한 · 정지 · 탈퇴.
 * 실행: npm test                                   (전체)
 *       npx vitest run tests/flow-matching.test.ts      (이 파일만)
 * 기한이 지난 상황은 소개·응답 시각을 과거로 돌려 만든다(실제 예약 작업 함수를 그대로 호출한다).
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  expireNoReplyIntroductions,
  findMatchTicketHolds,
  getSuspensionDeadline,
  listChosenMe,
  listVisibleMutuals,
  suspendUnpaidMatchMembers,
} from "@/features/introduction/server/repository";
import { GENDER, MEMBER_STATUS } from "@/features/member/domain/member-options";
import { withdrawMember } from "@/features/member/server/repository";
import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_HOLD } from "@/features/payment/domain/match-ticket";
import { getMatchTicketBalance, getQuota } from "@/features/payment/server/repository";
import { prisma } from "@/shared/server/prisma";
import { daysAgo, resetDb } from "./helpers/db";
import { giveMatchTickets, readyMember, signUp } from "./helpers/factory";
import { INTRO_RESPONSE, introIdOf, introduce, introducedPair, mutualPair, respondToChosenBy, respondToIntro } from "./helpers/flow";

beforeEach(resetDb);

const statusOf = async (id: number) => (await prisma.memberAccount.findUniqueOrThrow({ where: { id } })).status;

/** 서로 매칭 희망이 된 시각을 과거로 돌린다(두 사람의 응답 시각). */
async function backdateMutual(a: number, b: number, days: number): Promise<void> {
  await prisma.matchIntroduction.updateMany({
    where: { OR: [{ memberId: a, targetId: b }, { memberId: b, targetId: a }] },
    data:  { respondedAt: daysAgo(days) },
  });
}

describe("서로 매칭 희망", () => {
  it("한쪽이 매칭 희망을 보내고 상대도 매칭 희망으로 답하면 서로 매칭 희망이 된다", async () => {
    const { man, woman } = await mutualPair();

    expect((await listVisibleMutuals(man)).map((m) => m.mutual)).toEqual([true]);
    expect((await listVisibleMutuals(woman)).map((m) => m.mutual)).toEqual([true]);
  });

  it("매칭권이 없으면 두 사람 모두 '매칭권 미구매'로 묶이고, 정지 예정 기한(매칭권)이 생긴다", async () => {
    const { man, woman } = await mutualPair();
    const holds          = await findMatchTicketHolds([man, woman]);

    expect(holds.get(man)).toBe(MATCH_TICKET_HOLD.UNPAID);
    expect(holds.get(woman)).toBe(MATCH_TICKET_HOLD.UNPAID);

    const deadline = await getSuspensionDeadline(man);
    expect(deadline?.cause).toBe("match_unpaid");
    expect(Math.round((deadline!.at.getTime() - Date.now()) / 86_400_000)).toBe(MATCH_TICKET_DEADLINE_DAYS);
  });

  it("묶인 회원은 새 소개를 받지 못한다", async () => {
    const { man } = await mutualPair();
    const other   = await readyMember(GENDER.FEMALE);

    expect(await introduce(man, [other])).toBe("ticket_hold");
  });

  it("묶인 회원은 이미 받아 둔 다른 소개에도 답할 수 없다", async () => {
    const [man, first, second] = [await readyMember(GENDER.MALE), await readyMember(GENDER.FEMALE), await readyMember(GENDER.FEMALE)];
    expect(await introduce(man, [first, second])).toBe("ok"); // 묶이기 전에 두 명을 한꺼번에 소개받는다

    await respondToIntro(man, first, INTRO_RESPONSE.OK);
    await respondToChosenBy(first, man, INTRO_RESPONSE.OK); // 첫 번째와 서로 매칭 희망 → 매칭권이 없어 묶인다

    const res = await respondToIntro(man, second, INTRO_RESPONSE.OK);

    expect(res.status).toBe(409);
    expect(res.body.message).toContain("매칭권");
  });
});

describe("매칭권과 연락처 공개", () => {
  it("한 사람만 매칭권을 받으면 그 사람만 풀리고, 연락처는 아직 공개되지 않는다", async () => {
    const { man, woman } = await mutualPair();

    await giveMatchTickets(man);

    const holds = await findMatchTicketHolds([man, woman]);
    expect(holds.has(man)).toBe(false);
    expect(holds.get(woman)).toBe(MATCH_TICKET_HOLD.UNPAID);
    expect((await getMatchTicketBalance(man)).remaining).toBe(0); // 한 장을 바로 썼다
    expect((await listChosenMe(woman))[0].partnerPhone).toBeNull();
  });

  it("두 사람 모두 매칭권이 확인되면 서로의 연락처가 공개된다", async () => {
    const { man, woman } = await mutualPair();

    await giveMatchTickets(man);
    await giveMatchTickets(woman);

    expect((await findMatchTicketHolds([man, woman])).size).toBe(0);

    const manPhone   = (await prisma.memberAccount.findUniqueOrThrow({ where: { id: man } })).phone;
    const womanPhone = (await prisma.memberAccount.findUniqueOrThrow({ where: { id: woman } })).phone;

    expect((await listChosenMe(woman)).find((c) => c.mutual)?.partnerPhone).toBe(manPhone);
    expect((await listChosenMe(man)).find((c) => c.mutual)?.partnerPhone).toBe(womanPhone);
  });

  it("서로 매칭 희망이 되기 전에 지급받은 매칭권은 그 순간 바로 쓰여 묶이지 않는다", async () => {
    const { man, woman } = await introducedPair();
    await giveMatchTickets(man);
    await giveMatchTickets(woman);

    await respondToIntro(man, woman, INTRO_RESPONSE.OK);
    await respondToChosenBy(woman, man, INTRO_RESPONSE.OK);

    expect((await findMatchTicketHolds([man, woman])).size).toBe(0);
    expect((await listChosenMe(woman)).find((c) => c.mutual)?.partnerPhone).toBeTruthy();
  });
});

describe("기한이 지났을 때(예약 작업)", () => {
  it("기한 안에는 아무도 정지되지 않는다", async () => {
    const { man, woman } = await mutualPair();
    await backdateMutual(man, woman, MATCH_TICKET_DEADLINE_DAYS - 1);

    const { suspended } = await suspendUnpaidMatchMembers();

    expect(suspended).toEqual([]);
    expect(await statusOf(woman)).toBe(MEMBER_STATUS.ACTIVE);
  });

  it("매칭권을 사지 않은 쪽은 정지되고, 산 쪽은 매칭권을 돌려받는다", async () => {
    const { man, woman } = await mutualPair();
    await giveMatchTickets(man); // 남자만 매칭권 확인
    await backdateMutual(man, woman, MATCH_TICKET_DEADLINE_DAYS + 1);

    const { suspended } = await suspendUnpaidMatchMembers();

    expect(suspended).toEqual([woman]);
    expect(await statusOf(woman)).toBe(MEMBER_STATUS.SUSPENDED);
    expect(await statusOf(man)).toBe(MEMBER_STATUS.ACTIVE);
    expect((await getMatchTicketBalance(man)).remaining).toBe(1); // 쓰지 못한 매칭권이 보유분으로 돌아왔다
    expect((await prisma.memberAccount.findUniqueOrThrow({ where: { id: woman } })).suspendReason).not.toBe("");
  });

  it("받은 소개에 기한 안에 답하지 않으면 받은 회원이 정지된다", async () => {
    const { man, woman } = await introducedPair();
    await prisma.matchIntroduction.update({ where: { id: await introIdOf(man, woman) }, data: { createdAt: daysAgo(3) } });

    const { suspended } = await expireNoReplyIntroductions();

    expect(suspended).toEqual([man]);
    expect(await statusOf(man)).toBe(MEMBER_STATUS.SUSPENDED);
    expect(await statusOf(woman)).toBe(MEMBER_STATUS.ACTIVE);
  });

  it("나를 선택한 분에게 기한 안에 답하지 않으면 정지되고, 보낸 쪽은 소개 수를 돌려받는다", async () => {
    const { man, woman } = await introducedPair();
    await respondToIntro(man, woman, INTRO_RESPONSE.OK);
    expect((await getQuota(man)).remaining).toBe(7);

    await prisma.matchIntroduction.update({ where: { id: await introIdOf(man, woman) }, data: { respondedAt: daysAgo(3) } });
    const { restored, suspended } = await expireNoReplyIntroductions();

    expect(suspended).toEqual([woman]);
    expect(restored).toEqual([man]);
    expect(await statusOf(woman)).toBe(MEMBER_STATUS.SUSPENDED);
    expect((await getQuota(man)).remaining).toBe(8);
  });
});

describe("정지·탈퇴", () => {
  it("탈퇴하면 프로필·사진이 지워지고 이름·번호만 분리 보관되며, 같은 번호로 다시 가입할 수 있다", async () => {
    const id      = await signUp();
    const account = await prisma.memberAccount.findUniqueOrThrow({ where: { id }, include: { profile: true } });
    await prisma.memberAccount.update({ where: { id }, data: { status: MEMBER_STATUS.ACTIVE } });

    await withdrawMember(id);

    const after = await prisma.memberAccount.findUniqueOrThrow({ where: { id }, include: { profile: true, withdrawal: true } });
    expect(after.status).toBe(MEMBER_STATUS.WITHDRAWN);
    expect(after.profile).toBeNull();
    expect(after.phone).toBe(`w${id}`); // 원래 번호는 비워 같은 번호로 다시 가입할 수 있다
    expect(after.withdrawal).toMatchObject({ name: account.profile!.name, phone: account.phone });

    const again = await signUp({ phone: account.phone });
    expect(again).not.toBe(id);
  });

  it("탈퇴하면 그 회원과 끝나지 않은 다른 회원의 소개 수를 돌려준다", async () => {
    const { man, woman } = await introducedPair();
    expect((await getQuota(man)).remaining).toBe(7);

    await withdrawMember(woman);

    expect((await getQuota(man)).remaining).toBe(8);
  });
});
