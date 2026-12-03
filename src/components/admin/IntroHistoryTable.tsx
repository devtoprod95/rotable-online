import Link from "next/link";
import { HintTip } from "@/components/admin/HintTip";
import { INTRO_RESPONSE, INTRO_RESPONSE_LABEL, ORDER_STATUS_LABEL, type IntroResponse } from "@/domain/payment";
import { formatDateTime } from "@/lib/format-date";
import type { IntroHistoryRow } from "@/server/repositories/introduction";

/** 매칭 성사의 기준 설명(소개 이력의 필터·열 제목·회원별 이력이 같이 쓴다). */
export const MATCH_HINT = "소개받은 회원과 소개된 상대가 서로 매칭 희망한 경우예요. 두 사람의 소개 기록(회원 → 상대, 상대 → 회원)이 모두 매칭 희망일 때 성사로 봐요.";

const RESPONSE_COLOR: Record<IntroResponse, string> = {
  [INTRO_RESPONSE.NONE]: "bg-yellow-lt",
  [INTRO_RESPONSE.OK]:   "bg-green-lt",
  [INTRO_RESPONSE.PASS]: "bg-secondary-lt",
};

function ResponseBadge({ response }: { response: IntroResponse | null }) {
  return response === null
    ? <span className="text-secondary">-</span>
    : <span className={`badge ${RESPONSE_COLOR[response]}`}>{INTRO_RESPONSE_LABEL[response]}</span>;
}

/**
 * 소개 이력 표. 소개 1건 = 1행. 회원별 이력에서는 이미 정해진 쪽(hide)의 열을 숨긴다.
 */
export function IntroHistoryTable({ items, hide }: { items: IntroHistoryRow[]; hide?: "member" | "target" }) {
  return (
    <div className="table-responsive">
      <table className="table table-hover table-vcenter card-table">
        <thead>
          <tr>
            <th>소개 일시</th>
            {hide !== "member" ? <th>소개받은 회원</th> : null}
            {hide !== "target" ? <th>소개된 상대</th> : null}
            <th>회원의 응답</th>
            <th>상대의 응답</th>
            <th>매칭 <HintTip text={MATCH_HINT} /></th>
            <th>소개한 관리자</th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.id}>
              <td className="text-secondary">{formatDateTime(r.createdAt)}</td>
              {hide !== "member" ? <td><Link href={`/admin/members/${r.memberId}`} className="fw-bold">{r.memberName}</Link></td> : null}
              {hide !== "target" ? <td><Link href={`/admin/members/${r.targetId}`}>{r.targetName}</Link></td> : null}
              <td>
                <ResponseBadge response={r.response} />
                {r.respondedAt ? <div className="text-secondary small">{formatDateTime(r.respondedAt)}</div> : null}
              </td>
              <td><ResponseBadge response={r.reverseResponse} /></td>
              <td>
                {r.matched ? <span className="badge bg-pink-lt">매칭 성사</span> : <span className="text-secondary">-</span>}
                {r.orderStatus !== null ? <div className="text-secondary small">매칭권 {ORDER_STATUS_LABEL[r.orderStatus]}</div> : null}
              </td>
              <td className="text-secondary">{r.adminName ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
