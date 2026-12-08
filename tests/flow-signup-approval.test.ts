/**
 * 기능 테스트 1: 가입 → 승인·거절 → 이용권 지급.
 * 실행: npm test                                      (전체)
 *       npx vitest run tests/flow-signup-approval.test.ts   (이 파일만)
 * 테스트 전용 스키마(public_online_test)에서만 돌고, 테스트마다 데이터를 비운다.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { REQUIRED_CONSENT_KINDS } from "@/features/auth/domain/consents";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { approveMember, createMember, rejectMember } from "@/features/member/server/repository";
import { getQuota } from "@/features/payment/server/repository";
import { prisma } from "@/shared/server/prisma";
import { approvedMember, readyMember, signUp, signupInput } from "./helpers/factory";
import { resetDb } from "./helpers/db";

beforeEach(resetDb);

describe("가입", () => {
  it("가입하면 심사 대기 회원이 되고, 프로필과 필수 동의가 모두 저장된다", async () => {
    const id      = await signUp();
    const account = await prisma.memberAccount.findUniqueOrThrow({ where: { id }, include: { profile: true, consents: true } });

    expect(account.status).toBe(MEMBER_STATUS.PENDING);
    expect(account.profile?.name).toBeTruthy();
    // 동의 항목을 새로 만들었는데 DB 허용값(CHECK)을 고치지 않으면 여기서 가입이 막힌다.
    expect(account.consents.map((c) => c.kind).sort()).toEqual([...REQUIRED_CONSENT_KINDS].sort());
  });

  it("같은 휴대폰 번호로는 두 번 가입할 수 없다", async () => {
    const input = signupInput();

    expect(await createMember(input, "hash", [])).toMatchObject({ id: expect.any(Number) });
    expect(await createMember({ ...input, name: "다른사람" }, "hash", [])).toBe("duplicate_phone");
  });
});

describe("승인과 거절", () => {
  it("심사 대기 회원을 승인하면 승인 완료가 되고 선호 조건 기본 개수가 정해진다", async () => {
    const id = await signUp();

    expect(await approveMember(id, 4)).toBe(true);

    const account = await prisma.memberAccount.findUniqueOrThrow({ where: { id } });
    expect(account.status).toBe(MEMBER_STATUS.ACTIVE);
    expect(account.prefPickLimit).toBe(4);
  });

  it("이미 승인된 회원은 다시 승인되지 않는다", async () => {
    const id = await approvedMember();

    expect(await approveMember(id, 4)).toBe(false);
  });

  it("거절하면 사유가 남고 승인 완료가 되지 않는다", async () => {
    const id = await signUp();

    expect(await rejectMember(id, "사진이 흐려요")).toBe(true);

    const account = await prisma.memberAccount.findUniqueOrThrow({ where: { id } });
    expect(account.status).toBe(MEMBER_STATUS.REJECTED);
    expect(account.rejectReason).toBe("사진이 흐려요");
    expect(await approveMember(id, 4)).toBe(false); // 거절된 회원은 바로 승인할 수 없다(다시 요청해야 한다)
  });
});

describe("이용권 지급", () => {
  it("Basic 이용권을 지급하면 소개를 8번 받을 수 있다", async () => {
    const id    = await readyMember();
    const quota = await getQuota(id);

    expect(quota).toMatchObject({ granted: 8, used: 0, remaining: 8 });
  });

  it("가입만 한 회원은 받을 수 있는 소개가 없다", async () => {
    const id = await signUp();

    expect((await getQuota(id)).granted).toBe(0);
  });
});
