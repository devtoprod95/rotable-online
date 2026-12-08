/**
 * 기능 테스트 2: 운영진 소개 → 회원의 응답(매칭 희망·패스).
 * 실행: npm test                                  (전체)
 *       npx vitest run tests/flow-introduction.test.ts   (이 파일만)
 * 회원 응답은 실제 API 코드(app/api/member/.../respond)를 호출하고, 로그인 확인·알림 전송만 대신한다(tests/setup/mocks.ts).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { countNewMatches, getMatchCounts, listChosenMe, listNewIntroductions } from "@/features/introduction/server/repository";
import { GENDER } from "@/features/member/domain/member-options";
import { getQuota } from "@/features/payment/server/repository";
import { prisma } from "@/shared/server/prisma";
import { approvedMember, readyMember } from "./helpers/factory";
import { INTRO_RESPONSE, introduce, introducedPair, respondToIntro } from "./helpers/flow";
import { resetDb } from "./helpers/db";

beforeEach(resetDb);

describe("운영진이 소개하기", () => {
  it("소개하면 받은 회원의 남은 소개 수가 줄고, 받은 소개에 나타난다", async () => {
    const { man, woman } = await introducedPair();

    expect((await getQuota(man)).remaining).toBe(7);
    expect((await listNewIntroductions(man)).map((i) => i.profile?.name)).toHaveLength(1);
    expect((await countNewMatches(man)) >= 1).toBe(true);
    expect(woman).not.toBe(man);
  });

  it("이용권이 없는 회원에게는 소개할 수 없다", async () => {
    const man   = await approvedMember(GENDER.MALE); // 승인만 하고 이용권은 지급하지 않음
    const woman = await readyMember(GENDER.FEMALE);

    expect(await introduce(man, [woman])).toBe("no_quota");
  });

  it("같은 성별끼리는 소개할 수 없다", async () => {
    const [a, b] = [await readyMember(GENDER.MALE), await readyMember(GENDER.MALE)];

    expect(await introduce(a, [b])).toBe("invalid");
  });

  it("승인 완료가 아닌 회원(심사 대기)은 소개할 수 없다", async () => {
    const man   = await readyMember(GENDER.MALE);
    const woman = await readyMember(GENDER.FEMALE);

    await prisma.memberAccount.update({ where: { id: woman }, data: { status: "pending" } });

    expect(await introduce(man, [woman])).toBe("invalid");
  });

  it("같은 상대를 두 번 소개할 수 없다", async () => {
    const { man, woman } = await introducedPair();

    expect(await introduce(man, [woman])).toBe("duplicate");
  });
});

describe("소개에 답하기", () => {
  it("매칭 희망을 보내면 상대의 '나를 선택한 분'에 나타난다(아직 서로 매칭 희망은 아니다)", async () => {
    const { man, woman } = await introducedPair();

    const res = await respondToIntro(man, woman, INTRO_RESPONSE.OK);
    expect(res.status).toBe(200);
    expect(res.body.data.mutual).toBe(false);

    const chosen = await listChosenMe(woman);
    expect(chosen).toHaveLength(1);
    expect(chosen[0]).toMatchObject({ mutual: false, partnerPhone: null });
    expect((await getMatchCounts(woman)).chosenMe.count).toBe(1);
    expect((await prisma.memberAccount.findUniqueOrThrow({ where: { id: woman } })).matchScore).toBe(1); // 매칭 희망을 받은 회원에게 점수가 쌓인다
  });

  it("패스하면 상대에게는 아무것도 나타나지 않는다", async () => {
    const { man, woman } = await introducedPair();

    expect((await respondToIntro(man, woman, INTRO_RESPONSE.PASS)).status).toBe(200);
    expect(await listChosenMe(woman)).toHaveLength(0);
  });

  it("이미 답한 소개는 바꿀 수 없다", async () => {
    const { man, woman } = await introducedPair();
    await respondToIntro(man, woman, INTRO_RESPONSE.PASS);

    expect((await respondToIntro(man, woman, INTRO_RESPONSE.OK)).status).toBe(409);
  });

  it("매칭 희망 또는 패스 외의 값은 거절한다", async () => {
    const { man, woman } = await introducedPair();

    expect((await respondToIntro(man, woman, "maybe" as never)).status).toBe(400);
  });
});
