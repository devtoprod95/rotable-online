import "server-only";
import type { Prisma } from "@/generated/prisma/client";

/**
 * 관리자 검색어 한 개의 회원 조건. 회원 목록·소개 이력이 같이 쓴다.
 * "#123" 은 회원번호, 숫자만(3자리 이상, 하이픈 무시)이면 휴대폰 번호 일부, 그 밖은 이름 일부.
 */
export function searchTermWhere(term: string): Prisma.MemberAccountWhereInput {
  const id     = /^#(\d{1,15})$/.exec(term);
  const digits = term.replace(/-/g, "");

  if (id) {
    return { id: BigInt(id[1]) };
  }

  return /^\d{3,}$/.test(digits) ? { phone: { contains: digits } } : { profile: { is: { name: { contains: term, mode: "insensitive" } } } };
}

/** 검색어를 쉼표·공백·줄바꿈으로 나눈다(여러 명을 한 번에 검색). */
export const splitSearchTerms = (q: string): string[] => q.split(/[,\s]+/).filter((term) => term !== "");
