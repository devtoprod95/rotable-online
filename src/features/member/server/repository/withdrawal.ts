import "server-only";
import { WITHDRAWAL_KEEP_YEARS, withdrawalKeepUntil } from "@/features/member/domain/member-options";
import type { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { prisma } from "@/shared/server/prisma";
import { closeIntroductionsWith } from "@/features/introduction/server/repository";

/** 회원 탈퇴와 탈퇴 회원 분리 보관. */

export type WithdrawResult = { fileKeys: string[] };

/**
 * 회원 탈퇴. 지울 수 있는 것은 모두 지우고, 다른 회원 화면에 보이는 기록만 남겨 "탈퇴 회원"으로 보이게 한다. 한 트랜잭션이다.
 * - 분리 보관: 결제·분쟁 확인에 필요한 이름·휴대폰 번호를 member_withdrawals 로 옮긴다(원본은 아래에서 지우거나 바꾼다). 기한이 지나면 purgeExpiredWithdrawals 가 지운다.
 * - 지움: 프로필, 사진 기록(파일 키를 돌려주면 호출한 쪽이 파일을 지운다), 세션, 약관 동의, 고른 조건,
 *         내가 받은 소개 중 상대에게 보이지 않는 것(아직 답하지 않음·패스).
 * - 남김(결제 기록, 전자상거래법 5년): 내 주문·환불·지급. 계정 행(status=withdrawn)에 연결된 채 남고 화면에는 "탈퇴 회원"으로 보인다.
 *   정지 회원의 주문과 같은 상태라 매칭권 계산(findReturnedMatchTickets 등)은 정지·탈퇴를 같은 규칙으로 본다.
 * - 돌려줌: 나를 소개받은 분의 끝나지 않은 소개(답 대기, 서로 매칭 희망이 아닌 매칭 희망)를 반환 표시해 그분의 소개 수를 1씩 돌려준다(목록에서 사라지고 주문 내역에 기록).
 * - 남김(상대에게 보임): 상대가 받은 소개(나를 소개받음), 내가 OK 해서 상대의 "나를 선택한 분"에 있는 소개, 상대의 매칭권 주문.
 *   상대의 결제 완료 매칭권 주문은 그대로 두고, 상대가 사지 않은 채 끝났으면 계산으로 자동 반환된다(findReturnedMatchTickets). 탈퇴한 회원과는 이어질 수 없다.
 * - 계정 행: status=withdrawn, 휴대폰 번호는 w+id(같은 번호로 다시 가입 가능), 비밀번호 해시는 비운다(로그인 불가).
 */
export async function withdrawMember(memberId: number): Promise<WithdrawResult> {
  return prisma.$transaction(async (tx) => {
    const [photos, account] = await Promise.all([
      tx.memberPhoto.findMany({ where: { memberId }, select: { fileKey: true } }),
      tx.memberAccount.findUniqueOrThrow({ where: { id: memberId }, select: { phone: true, profile: { select: { name: true } } } }),
    ]);
    const now = new Date();

    await tx.memberWithdrawal.create({ data: { memberId, name: account.profile?.name ?? "", phone: account.phone } });

    // 나와 끝나지 않은 다른 회원의 소개를 반환해 그분들의 소개 수를 돌려준다(정지와 같은 규칙, docs/product/suspend-withdraw.md).
    await closeIntroductionsWith(tx, memberId, "withdrawn", now);

    await tx.matchIntroduction.deleteMany({ where: { memberId, response: { not: "ok" }, tickets: { none: {} } } }); // 주문이 걸린 소개는 결제 기록이라 남긴다
    await tx.memberPhoto.deleteMany({ where: { memberId } });
    await tx.memberSession.deleteMany({ where: { memberId } });
    await tx.memberPushSubscription.deleteMany({ where: { memberId } }); // 탈퇴하면 모든 기기의 알림을 끊는다
    await tx.memberConsent.deleteMany({ where: { memberId } });
    await tx.memberPrefPick.deleteMany({ where: { memberId } });
    await tx.memberProfile.deleteMany({ where: { memberId } });
    await tx.memberAccount.update({
      where: { id: memberId },
      data:  {
        status:           "withdrawn",
        withdrawnAt:      now,
        phone:            `w${memberId}`,
        passwordHash:     "",
        failedLoginCount: 0,
        lockedUntil:      null,
        rejectReason:     "",
        reapplyMessage:   "",
      },
    });

    return { fileKeys: photos.map((p) => p.fileKey) };
  });
}

/** 분리 보관 중인 탈퇴 회원 한 명(최고관리자 화면). 결제 합계는 결제(payment_purchases)에서, 환불 합계는 환불(payment_refunds)에서 계산한다. */
export interface WithdrawalRow {
  memberId:      number;
  name:          string;
  phone:         string;
  withdrawnAt:   Date;
  keepUntil:     Date;
  paidCount:     number; // 결제 수(0원 무료 지급 포함)
  paidAmount:    number; // 받은 금액 합계
  refundedCount: number; // 환불·반환한 이용권 수
  refundAmount:  number; // 돌려준 금액 합계
}

export type WithdrawalSort = "newest" | "oldest";

/** 분리 보관 중인 탈퇴 회원 목록. 검색은 이름 또는 휴대폰 번호(숫자만, 부분 일치). */
export async function listWithdrawalsForAdmin(query: { searchType: "name" | "phone"; q: string; sort: WithdrawalSort; page: number; size: number }): Promise<Paged<WithdrawalRow>> {
  const phone = query.q.replace(/\D/g, "");
  const where: Prisma.MemberWithdrawalWhereInput = query.q === "" ? {} : query.searchType === "name" ? { name: { contains: query.q } } : { phone: { contains: phone === "" ? query.q : phone } };
  const total = await prisma.memberWithdrawal.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.memberWithdrawal.findMany({
    where,
    include: { member: { select: { withdrawnAt: true, purchases: { select: { amount: true } }, tickets: { select: { refund: { select: { amount: true } } } } } } },
    orderBy: [{ member: { withdrawnAt: query.sort === "oldest" ? "asc" : "desc" } }, { memberId: query.sort === "oldest" ? "asc" : "desc" }],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return {
    items: rows.map((r) => {
      const at   = r.member.withdrawnAt ?? new Date(0); // 이 테이블의 행은 탈퇴 때만 생기므로 withdrawnAt 이 항상 있다
      const refunds = r.member.tickets.flatMap((t) => (t.refund === null ? [] : [t.refund.amount]));

      return {
        memberId:      Number(r.memberId),
        name:          r.name,
        phone:         r.phone,
        withdrawnAt:   at,
        keepUntil:     withdrawalKeepUntil(at),
        paidCount:     r.member.purchases.length,
        paidAmount:    r.member.purchases.reduce((sum, p) => sum + p.amount, 0),
        refundedCount: refunds.length,
        refundAmount:  refunds.reduce((sum, amount) => sum + amount, 0),
      };
    }),
    total,
    page,
    size: query.size,
  };
}

/** 보관 기한(WITHDRAWAL_KEEP_YEARS)이 지난 탈퇴 회원의 이름·연락처를 지운다. 주문은 이름·연락처 없이 남는다(화면에는 "탈퇴 회원"). 지운 수를 돌려준다. */
export async function purgeExpiredWithdrawals(now: Date = new Date()): Promise<number> {
  const before = new Date(now);
  before.setFullYear(before.getFullYear() - WITHDRAWAL_KEEP_YEARS);
  const { count } = await prisma.memberWithdrawal.deleteMany({ where: { member: { withdrawnAt: { lt: before } } } });

  return count;
}
