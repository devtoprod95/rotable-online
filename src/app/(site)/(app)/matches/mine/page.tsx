import type { Metadata } from "next";
import { MyChoicesSection } from "@/features/introduction/components/MatchSections";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "내가 선택한 분" };

/**
 * 매칭 탭 내용. 자체 Suspense 를 두지 않는다: 처음 들어오면 탭 막대와 함께 한 번에 그려지고(matches/layout 의 Suspense),
 * 탭을 바꿀 때는 지금 화면을 그대로 둔 채 새 내용이 준비되면 바꾼다(그동안 정중앙 스피너).
 */
export default async function Page() {
  const member = await getCurrentMember();

  return member === null ? null : <MyChoicesSection memberId={member.id} />;
}
