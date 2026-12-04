import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MATCH_TAB_PATH } from "@/features/introduction/domain/match-tabs";

export const metadata: Metadata = { title: "매칭" };

/** /matches 로 들어오면 항상 서로 매칭 희망 탭으로 보낸다(데이터를 읽지 않으므로 바로 이동한다). */
export default function MatchesPage() {
  redirect(MATCH_TAB_PATH.MUTUAL);
}
